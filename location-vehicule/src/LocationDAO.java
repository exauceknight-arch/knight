import java.sql.*;
import java.util.ArrayList;
import java.util.List;

/** Enregistrement et lecture des locations dans MySQL. */
public class LocationDAO {

    public void ajouter(Location l) throws SQLException {
        String sql = "INSERT INTO location (bareme, client, type_vehicule, categorie, prix_horaire, "
                + "nb_heures, taux_remise, prix_brut, reduction, prix_net) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        try (Connection cn = Database.getConnection();
             PreparedStatement ps = cn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, l.getBareme());
            ps.setString(2, l.getClient());
            ps.setString(3, l.getTypeVehicule());
            ps.setString(4, l.getCategorie());
            ps.setDouble(5, l.getPrixHoraire());
            ps.setDouble(6, l.getNbHeures());
            ps.setDouble(7, l.getTauxRemise());
            ps.setDouble(8, l.getPrixBrut());
            ps.setDouble(9, l.getReduction());
            ps.setDouble(10, l.getPrixNet());
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (rs.next()) l.setId(rs.getInt(1));
            }
        }
    }

    /** Liste les locations d'un barème (examen), les plus récentes d'abord. */
    public List<Location> listerParBareme(String bareme) throws SQLException {
        List<Location> liste = new ArrayList<>();
        String sql = "SELECT * FROM location WHERE bareme = ? ORDER BY date_location DESC, id DESC";
        try (Connection cn = Database.getConnection();
             PreparedStatement ps = cn.prepareStatement(sql)) {
            ps.setString(1, bareme);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    liste.add(new Location(
                            rs.getInt("id"),
                            rs.getString("bareme"),
                            rs.getString("client"),
                            rs.getString("type_vehicule"),
                            rs.getString("categorie"),
                            rs.getDouble("prix_horaire"),
                            rs.getDouble("nb_heures"),
                            rs.getDouble("taux_remise"),
                            rs.getDouble("prix_brut"),
                            rs.getDouble("reduction"),
                            rs.getDouble("prix_net"),
                            rs.getTimestamp("date_location").toLocalDateTime()));
                }
            }
        }
        return liste;
    }

    public void supprimer(int id) throws SQLException {
        try (Connection cn = Database.getConnection();
             PreparedStatement ps = cn.prepareStatement("DELETE FROM location WHERE id = ?")) {
            ps.setInt(1, id);
            ps.executeUpdate();
        }
    }
}
