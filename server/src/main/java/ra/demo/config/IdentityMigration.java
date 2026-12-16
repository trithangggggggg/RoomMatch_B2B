package ra.demo.config;

import org.springframework.jdbc.core.ConnectionCallback;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.security.IdentityCrypto;

@Component
@Order(1)
@RequiredArgsConstructor
public class IdentityMigration implements CommandLineRunner {
    private final JdbcTemplate jdbc;
    private final IdentityCrypto crypto;

    private record Legacy(long id, String value) {}

    @Override
    @Transactional
    public void run(String... args) {
        boolean postgres = Boolean.TRUE.equals(jdbc.execute((ConnectionCallback<Boolean>) conn ->
                "PostgreSQL".equals(conn.getMetaData().getDatabaseProductName())));
        if (postgres) {
            if (Boolean.TRUE.equals(jdbc.queryForObject("""
                    select exists(select 1 from information_schema.columns where table_schema=current_schema()
                      and table_name='users' and column_name='id_card_number' and character_maximum_length < 255)
                    """, Boolean.class))) {
                jdbc.execute("alter table users alter column id_card_number type varchar(255)");
            }
            // A changed secret must never silently invalidate the blacklist or rewrite existing hashes.
            jdbc.query("select id_card_number from users where id_card_number like 'gcm1:%' limit 1",
                    (org.springframework.jdbc.core.RowCallbackHandler) rs -> crypto.decrypt(rs.getString(1)));
        }
        backfill();
        if (postgres) {
            jdbc.execute("""
                CREATE UNIQUE INDEX IF NOT EXISTS uq_users_active_verified_id_card ON users (id_card_hash)
                WHERE status = 'ACTIVE' AND ekyc_status = 'VERIFIED' AND id_card_hash IS NOT NULL
                """);
        }
    }

    @Transactional
    public void backfill() {
        long last = 0;
        while (true) {
            var rows = jdbc.query("""
                    select id, id_card_number from users where id > ? and id_card_number is not null
                      and (id_card_hash is null or id_card_number not like 'gcm1:%')
                    order by id limit 250 for update
                    """, (rs, n) -> new Legacy(rs.getLong(1), rs.getString(2)), last);
            if (rows.isEmpty()) break;
            for (Legacy row : rows) {
                String value = crypto.decrypt(row.value());
                jdbc.update("update users set id_card_number=?, id_card_hash=? where id=?",
                        crypto.encrypt(value), crypto.cardHash(value), row.id());
                last = row.id();
            }
        }
        if (Boolean.TRUE.equals(jdbc.queryForObject("""
                select exists(select 1 from users where status='ACTIVE' and ekyc_status='VERIFIED'
                and id_card_hash is not null group by id_card_hash having count(*) > 1)
                """, Boolean.class)))
            throw new IllegalStateException("Có CCCD trùng trên tài khoản ACTIVE/VERIFIED. Cần đối soát trước khi tạo chỉ mục.");
    }
}
