package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ra.demo.model.entity.ActionChallenge;

public interface ActionChallengeRepository extends JpaRepository<ActionChallenge, String> {}
