import java.sql.*;
import java.util.ArrayList;
import java.util.List;

/** Opérations CRUD sur la table etudiant. */
public class EtudiantDAO {

    public List<Etudiant> listerTous() throws SQLException {
        List<Etudiant> liste = new ArrayList<>();
        String sql = "SELECT * FROM etudiant ORDER BY nom, prenom";
        try (Connection cn = Database.getConnection();
             Statement st = cn.createStatement();
             ResultSet rs = st.executeQuery(sql)) {
            while (rs.next()) {
                liste.add(new Etudiant(
                        rs.getInt("id"),
                        rs.getString("matricule"),
                        rs.getString("nom"),
                        rs.getString("prenom"),
                        rs.getDate("date_naissance").toLocalDate(),
                        rs.getString("sexe"),
                        rs.getString("email"),
                        rs.getString("telephone"),
                        rs.getString("filiere"),
                        rs.getString("niveau")));
            }
        }
        return liste;
    }

    public boolean matriculeExiste(String matricule, int idIgnore) throws SQLException {
        String sql = "SELECT COUNT(*) FROM etudiant WHERE matricule = ? AND id <> ?";
        try (Connection cn = Database.getConnection();
             PreparedStatement ps = cn.prepareStatement(sql)) {
            ps.setString(1, matricule);
            ps.setInt(2, idIgnore);
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
                return rs.getInt(1) > 0;
            }
        }
    }

    public void ajouter(Etudiant e) throws SQLException {
        String sql = "INSERT INTO etudiant (matricule, nom, prenom, date_naissance, sexe, "
                + "email, telephone, filiere, niveau) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        try (Connection cn = Database.getConnection();
             PreparedStatement ps = cn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            remplir(ps, e);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (rs.next()) e.setId(rs.getInt(1));
            }
        }
    }

    public void modifier(Etudiant e) throws SQLException {
        String sql = "UPDATE etudiant SET matricule = ?, nom = ?, prenom = ?, date_naissance = ?, "
                + "sexe = ?, email = ?, telephone = ?, filiere = ?, niveau = ? WHERE id = ?";
        try (Connection cn = Database.getConnection();
             PreparedStatement ps = cn.prepareStatement(sql)) {
            remplir(ps, e);
            ps.setInt(10, e.getId());
            ps.executeUpdate();
        }
    }

    public void supprimer(int id) throws SQLException {
        try (Connection cn = Database.getConnection();
             PreparedStatement ps = cn.prepareStatement("DELETE FROM etudiant WHERE id = ?")) {
            ps.setInt(1, id);
            ps.executeUpdate();
        }
    }

    private void remplir(PreparedStatement ps, Etudiant e) throws SQLException {
        ps.setString(1, e.getMatricule());
        ps.setString(2, e.getNom());
        ps.setString(3, e.getPrenom());
        ps.setDate(4, Date.valueOf(e.getDateNaissance()));
        ps.setString(5, e.getSexe());
        ps.setString(6, e.getEmail());
        ps.setString(7, e.getTelephone());
        ps.setString(8, e.getFiliere());
        ps.setString(9, e.getNiveau());
    }
}
