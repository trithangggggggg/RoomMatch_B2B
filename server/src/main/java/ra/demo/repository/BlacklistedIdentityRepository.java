package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ra.demo.model.entity.BlacklistedIdentity;

public interface BlacklistedIdentityRepository extends JpaRepository<BlacklistedIdentity, Long> {
    boolean existsByIdentityHash(String hash);
    @org.springframework.data.jpa.repository.Query("select b.identityHash from BlacklistedIdentity b where b.identityHash in :hashes")
    java.util.Set<String> blockedHashes(java.util.Set<String> hashes);
}
