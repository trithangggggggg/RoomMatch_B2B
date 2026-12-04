package ra.demo.config;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import ra.demo.model.entity.User;
import ra.demo.repository.AmenityRepository;
import ra.demo.repository.UserRepository;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DataLoaderTest {
    @Mock UserRepository users;
    @Mock AmenityRepository amenities;
    @InjectMocks DataLoader loader;

    @Test
    void restartingDoesNotOverwriteAnExistingAccount() throws Exception {
        User existing = mock(User.class);
        when(users.findByEmail(anyString())).thenReturn(Optional.of(existing));
        when(amenities.count()).thenReturn(1L);

        loader.run();

        verifyNoInteractions(existing);
        verify(users, never()).save(any(User.class));
    }
}
