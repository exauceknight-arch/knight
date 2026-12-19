import java.time.LocalDateTime;

/** Une location facturée (une ligne de la table location). */
public class Location {
    private int id;
    private final String bareme;
    private final String client;
    private final String typeVehicule;
    private final String categorie;
    private final double prixHoraire;
    private final double nbHeures;
    private final double tauxRemise;
    private final double prixBrut;
    private final double reduction;
    private final double prixNet;
    private LocalDateTime dateLocation;

    public Location(int id, String bareme, String client, String typeVehicule, String categorie, double prixHoraire,
                    double nbHeures, double tauxRemise, double prixBrut, double reduction,
                    double prixNet, LocalDateTime dateLocation) {
        this.id = id;
        this.bareme = bareme;
        this.client = client;
        this.typeVehicule = typeVehicule;
        this.categorie = categorie;
        this.prixHoraire = prixHoraire;
        this.nbHeures = nbHeures;
        this.tauxRemise = tauxRemise;
        this.prixBrut = prixBrut;
        this.reduction = reduction;
        this.prixNet = prixNet;
        this.dateLocation = dateLocation;
    }

    public int getId() { return id; }
    public void setId(int id) { this.id = id; }
    public String getBareme() { return bareme; }
    public String getClient() { return client; }
    public String getTypeVehicule() { return typeVehicule; }
    public String getCategorie() { return categorie; }
    public double getPrixHoraire() { return prixHoraire; }
    public double getNbHeures() { return nbHeures; }
    public double getTauxRemise() { return tauxRemise; }
    public double getPrixBrut() { return prixBrut; }
    public double getReduction() { return reduction; }
    public double getPrixNet() { return prixNet; }
    public LocalDateTime getDateLocation() { return dateLocation; }
}
