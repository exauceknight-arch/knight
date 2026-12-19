import javax.swing.SwingUtilities;

/**
 * Examen 2025-2026 : Facturation de location.
 * Remise : 11 % pour « Privilégié », 5 % pour « Autres ».
 * HÉRITE de FenetreLocation : seuls le barème et les catégories sont définis ici.
 */
public class FacturationLocation2025 extends FenetreLocation {

    public FacturationLocation2025() {
        super("Facturation de location");
    }

    @Override
    protected String getBareme() {
        return "2025-2026";
    }

    @Override
    protected CategorieClient[] creerCategories() {
        return new CategorieClient[]{
                new ClientPrivilegie(11),   // objets de types différents rangés
                new ClientAutres(5)        // dans un tableau du type parent
        };
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> new FacturationLocation2025().setVisible(true));
    }
}
