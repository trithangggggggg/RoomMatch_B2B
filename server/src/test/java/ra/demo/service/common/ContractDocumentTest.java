package ra.demo.service.common;

import org.junit.jupiter.api.Test;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.request.ContractRequest;
import ra.demo.model.entity.Contract;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class ContractDocumentTest {
    @Test void rejectsMissingMalformedAndOutOfBoundsInk() {
        for (String value : List.of("", "0,0", "10,10 10,10 10,10 10,10 10,10",
                "<svg/>", "10,20 20,50 30,60 45,70 601,10", "1,1 ".repeat(9000)))
            assertThrows(CustomException.class, () -> ContractDocument.validateInk(value));
    }

    @Test void rejectsNonImagesAndOversizedPageSets() {
        var request = new ContractRequest();
        request.setDocumentTitle("Hợp đồng");
        request.setDocumentStyle("modern");
        request.setLandlordInk("10,20 20,50 30,60 45,70 100,10");
        request.setDocumentPages(List.of("bm90IGFuIGltYWdl"));
        assertThrows(CustomException.class, () -> ContractDocument.prepare(new Contract(), request));
        request.setDocumentPages(java.util.Collections.nCopies(9, "a"));
        assertThrows(CustomException.class, () -> ContractDocument.prepare(new Contract(), request));
    }
}
