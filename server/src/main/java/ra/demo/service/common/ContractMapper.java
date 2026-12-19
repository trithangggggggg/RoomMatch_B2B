package ra.demo.service.common;

import ra.demo.model.dto.response.ContractResponse;
import ra.demo.model.dto.response.RoommateResponse;
import ra.demo.model.entity.Contract;
import ra.demo.util.IdentityCardMask;

import java.util.List;

public final class ContractMapper {
    private ContractMapper() {}

    public static ContractResponse forTenantOrAdmin(Contract contract) {
        return map(contract, true);
    }

    public static ContractResponse forAdminList(Contract contract) {
        ContractResponse result = map(contract, false);
        result.setNotes(contract.getAdminNotes());
        result.setLandlordCmnd(null);
        result.setTenantCmnd(null);
        result.setLandlordDob(null);
        result.setTenantDob(null);
        result.setTenantHktt(null);
        result.setLandlordHktt(null);
        result.setLandlordCmndDate(null);
        result.setLandlordCmndPlace(null);
        return result;
    }

    public static ContractResponse forLandlord(Contract contract) {
        ContractResponse response = map(contract, false);
        response.setRoommates(contract.getRoommates() == null ? List.of() : contract.getRoommates().stream()
                .map(roommate -> RoommateResponse.from(roommate, true))
                .toList());
        return response;
    }

    private static ContractResponse map(Contract contract, boolean discloseIdentity) {
        boolean reviewed = contract.getReview() != null;
        int headcount = 1 + (contract.getRoommates() != null ? contract.getRoommates().size() : 0);

        return ContractResponse.builder()
                .id(contract.getId())
                .roomId(contract.getRoom().getId())
                .roomName(contract.getRoom().getRoomName())
                .roomAddress(contract.getSignedRoomAddress() != null ? contract.getSignedRoomAddress() : contract.getRoom().getAddress())
                .landlordId(contract.getLandlord().getId())
                .landlordName(contract.getSignedLandlordName() != null ? contract.getSignedLandlordName() : contract.getLandlord().getFullName())
                .landlordPhone(contract.getSignedLandlordPhone() != null ? contract.getSignedLandlordPhone() : contract.getLandlord().getPhoneNumber())
                .tenantId(contract.getTenant().getId())
                .tenantName(contract.getSignedTenantName() != null ? contract.getSignedTenantName() : contract.getTenant().getFullName())
                .tenantPhone(contract.getSignedTenantPhone() != null ? contract.getSignedTenantPhone() : contract.getTenant().getPhoneNumber())
                .tenantEmail(contract.getTenant().getEmail())
                .startDate(contract.getStartDate())
                .endDate(contract.getEndDate())
                .depositAmount(contract.getDepositAmount())
                .heldDepositAmount(contract.getHeldDepositAmount() == null ? 0.0 : contract.getHeldDepositAmount())
                .depositCustodyStatus(contract.getDepositCustodyStatus() == null
                        ? ra.demo.model.enums.DepositCustodyStatus.NOT_HELD : contract.getDepositCustodyStatus())
                .settlementDeductionAmount(contract.getSettlementDeductionAmount() == null ? 0.0 : contract.getSettlementDeductionAmount())
                .settlementRefundAmount(contract.getSettlementRefundAmount() == null ? 0.0 : contract.getSettlementRefundAmount())
                .settlementReason(contract.getSettlementReason())
                .settlementTenantNote(contract.getSettlementTenantNote())
                .settlementProposedAt(contract.getSettlementProposedAt())
                .depositReleasedAt(contract.getDepositReleasedAt())
                .monthlyRent(contract.getMonthlyRent())
                .commercialFeesEnabled(contract.isCommercialFeesEnabled())
                .status(contract.getStatus())
                .documentStyle(contract.getDocumentStyle())
                .documentTitle(contract.getDocumentTitle())
                .landlordSignedAt(contract.getLandlordSignedAt())
                .tenantSignedAt(contract.getTenantSignedAt())
                .notes(contract.getNotes())
                .landlordDob(contract.getLandlordDob())
                .landlordHktt(contract.getLandlordHktt())
                .landlordCmnd(contract.getLandlordCmnd())
                .landlordCmndDate(contract.getLandlordCmndDate())
                .landlordCmndPlace(contract.getLandlordCmndPlace())
                .tenantDob(contract.getTenantDob())
                .tenantHktt(contract.getTenantHktt())
                .tenantCmnd(discloseIdentity ? contract.getTenantCmnd() : IdentityCardMask.forDisplay(contract.getTenantCmnd()))
                .tenantCmndDate(discloseIdentity ? contract.getTenantCmndDate() : null)
                .tenantCmndPlace(discloseIdentity ? contract.getTenantCmndPlace() : null)
                .floorNumber(contract.getFloorNumber())
                .roomNumber(contract.getRoomNumber())
                .paymentMethod(contract.getPaymentMethod())
                .electricityPrice(contract.getElectricityPrice())
                .waterPrice(contract.getWaterPrice())
                .internetPrice(contract.getRoom().getInternetPrice())
                .cleaningFee(contract.getRoom().getCleaningFee())
                .headcount(headcount)
                .reviewed(reviewed)
                .createdAt(contract.getCreatedAt())
                .build();
    }
}
