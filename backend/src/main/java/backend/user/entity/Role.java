package backend.user.entity;

import lombok.Getter;
import jakarta.persistence.*;

@Getter
@Entity
@Table(name = "roles")
public class Role {
    @Id private Long id;
    private String code;

    protected Role() {}
}
