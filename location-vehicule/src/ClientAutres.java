/** Client de la catégorie « Autres » : HÉRITE de CategorieClient. */
public class ClientAutres extends CategorieClient {

    public ClientAutres(double tauxRemise) {
        super(tauxRemise);
    }

    @Override
    public String getLibelle() { return "Autres"; }

    @Override
    public String getCode() { return "AUTRES"; }

    /** REDÉFINITION : sans remise (taux 0 %), on évite tout calcul. */
    @Override
    public double calculerReduction(double prixBrut) {
        return getTauxRemise() == 0 ? 0 : super.calculerReduction(prixBrut);
    }
}
