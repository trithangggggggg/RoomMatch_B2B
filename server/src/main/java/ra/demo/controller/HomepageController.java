package ra.demo.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.model.entity.*;
import ra.demo.model.enums.RoomStatus;
import ra.demo.repository.*;
import ra.demo.service.common.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.security.Principal;
import java.util.*;

@RestController
@RequiredArgsConstructor
public class HomepageController {
    private final HomepageConfigRepository configs;
    private final RoomRepository rooms;
    private final CommonRoomService service;
    private final AuditLogService audit;
    private final ObjectMapper mapper;

    @GetMapping("/api/public/homepage-config")
    public JsonNode config() {
        return mapper.readTree(configs.findById(1L).map(HomepageConfig::getConfigJson).orElse("{}"));
    }

    @PutMapping("/api/admin/homepage-config")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public JsonNode save(@RequestBody JsonNode body, Principal actor) {
        String json = mapper.writeValueAsString(body);
        JsonNode pins = body.path("featuredRoomIds");
        if (!body.isObject() || json.length() > 250000 ||
                (!pins.isMissingNode() && (!pins.isArray() || pins.size() > 6))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid homepage configuration");
        }
        Set<Long> ids = new HashSet<>();
        for (JsonNode pin : pins) {
            if (!pin.isIntegralNumber() || !pin.canConvertToLong() || pin.asLong() <= 0 || !ids.add(pin.asLong()))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid featured room");
        }
        HomepageConfig config = new HomepageConfig();
        config.setConfigJson(json);
        configs.save(config);
        audit.record(actor.getName(), "UPDATE_HOMEPAGE", "HomepageConfig", 1L, "Updated homepage configuration");
        return body;
    }

    @GetMapping("/api/rooms/featured")
    @Transactional(readOnly = true)
    public List<RoomResponse> featured() {
        Set<Long> ids = new LinkedHashSet<>();
        for (JsonNode pin : config().path("featuredRoomIds")) {
            if (ids.size() < 6 && pin.isIntegralNumber()) ids.add(pin.asLong());
        }
        Map<Long, Room> available = new HashMap<>();
        for (Room room : rooms.findAllById(ids)) {
            if (room.getStatus() == RoomStatus.DISPLAYING) available.put(room.getId(), room);
        }
        ids.retainAll(available.keySet());
        if (ids.size() < 6) {
            for (Room room : rooms.findTop6ByStatusOrderByCreatedAtDescIdDesc(RoomStatus.DISPLAYING)) {
                available.put(room.getId(), room);
                ids.add(room.getId());
            }
        }
        return ids.stream().limit(6).map(available::get).map(service::mapToRoomResponse).toList();
    }
}
