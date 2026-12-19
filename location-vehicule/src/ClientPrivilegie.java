/** Client de la catégorie « Privilégié » : HÉRITE de CategorieClient. */
public class ClientPrivilegie extends CategorieClient {

    public ClientPrivilegie(double tauxRemise) {
        super(tauxRemise);              // appel du constructeur de la classe parente
    }

    @Override
    public String getLibelle() { return "Privilégié"; }

    @Override
    public String getCode() { return "PRIVILEGIE"; }
}
