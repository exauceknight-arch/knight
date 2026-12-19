/**
 * Catégorie de client (classe ABSTRAITE) : on ne peut pas faire « new CategorieClient(...) ».
 * Chaque sous-classe (ClientPrivilegie, ClientAutres) donne son propre libellé et son code :
 * c'est le POLYMORPHISME.
 */
public abstract class CategorieClient {

    // ENCAPSULATION : taux de remise privé, lu par un getter
    private final double tauxRemise;   // en %

    protected CategorieClient(double tauxRemise) {
        this.tauxRemise = tauxRemise;
    }

    /** Nom affiché à l'écran : chaque sous-classe le REDÉFINIT. */
    public abstract String getLibelle();

    /** Code enregistré dans la base MySQL : chaque sous-classe le REDÉFINIT. */
    public abstract String getCode();

    public double getTauxRemise() {
        return tauxRemise;
    }

    /** Réduction (arrondie au centime) sur un prix brut. Une sous-classe peut la redéfinir. */
    public double calculerReduction(double prixBrut) {
        return Math.round(prixBrut * tauxRemise) / 100.0;   // = arrondi(prixBrut * taux / 100)
    }

    /** Prix net = brut - réduction : le même code sert à toutes les catégories. */
    public final double calculerPrixNet(double prixBrut) {
        return prixBrut - calculerReduction(prixBrut);       // appel POLYMORPHE
    }

    /** JComboBox affiche toString() : on renvoie le libellé de la sous-classe. */
    @Override
    public String toString() {
        return getLibelle();
    }
}
