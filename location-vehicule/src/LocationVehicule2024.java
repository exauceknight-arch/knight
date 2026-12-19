import javax.swing.SwingUtilities;

/**
 * Examen 2024-2025 : Location de véhicules.
 * Remise : 15 % pour « Privilégié », 0 % pour « Autres ».
 * HÉRITE de FenetreLocation : seuls le barème et les catégories sont définis ici.
 */
public class LocationVehicule2024 extends FenetreLocation {

    public LocationVehicule2024() {
        super("Location de véhicules");
    }

    @Override
    protected String getBareme() {
        return "2024-2025";
    }

    @Override
    protected CategorieClient[] creerCategories() {
        return new CategorieClient[]{
                new ClientPrivilegie(15),   // objets de types différents rangés
                new ClientAutres(0)        // dans un tableau du type parent
        };
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> new LocationVehicule2024().setVisible(true));
    }
}
