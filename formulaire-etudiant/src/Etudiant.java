import java.time.LocalDate;

/** Représente un étudiant (une ligne de la table etudiant). */
public class Etudiant {
    private int id;
    private String matricule;
    private String nom;
    private String prenom;
    private LocalDate dateNaissance;
    private String sexe;
    private String email;
    private String telephone;
    private String filiere;
    private String niveau;

    public Etudiant(int id, String matricule, String nom, String prenom, LocalDate dateNaissance,
                    String sexe, String email, String telephone, String filiere, String niveau) {
        this.id = id;
        this.matricule = matricule;
        this.nom = nom;
        this.prenom = prenom;
        this.dateNaissance = dateNaissance;
        this.sexe = sexe;
        this.email = email;
        this.telephone = telephone;
        this.filiere = filiere;
        this.niveau = niveau;
    }

    public int getId() { return id; }
    public void setId(int id) { this.id = id; }
    public String getMatricule() { return matricule; }
    public String getNom() { return nom; }
    public String getPrenom() { return prenom; }
    public LocalDate getDateNaissance() { return dateNaissance; }
    public String getSexe() { return sexe; }
    public String getEmail() { return email; }
    public String getTelephone() { return telephone; }
    public String getFiliere() { return filiere; }
    public String getNiveau() { return niveau; }
}
