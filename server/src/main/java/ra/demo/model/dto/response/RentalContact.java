package ra.demo.model.dto.response;

public record RentalContact(Long contractId, Long roomId, String roomName, Double monthlyRent,
                            Long partnerId, String partnerName, String nickname) {}
