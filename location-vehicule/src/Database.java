import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Properties;

/** Ouvre les connexions MySQL à partir du fichier db.properties. */
public final class Database {
    private static final Properties CONFIG = new Properties();

    static {
        try (InputStream in = new FileInputStream("db.properties")) {
            CONFIG.load(in);
        } catch (IOException e) {
            // Valeurs par défaut si le fichier est absent
            CONFIG.setProperty("db.url",
                    "jdbc:mysql://localhost:3306/location_vehicules?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC");
            CONFIG.setProperty("db.user", "root");
            CONFIG.setProperty("db.password", "");
        }
    }

    private Database() { }

    public static Connection getConnection() throws SQLException {
        return DriverManager.getConnection(
                CONFIG.getProperty("db.url"),
                CONFIG.getProperty("db.user"),
                CONFIG.getProperty("db.password"));
    }
}
