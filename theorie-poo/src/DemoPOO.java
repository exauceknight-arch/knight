import java.util.ArrayList;
import java.util.List;

/*
 * Révision POO en Java sur le thème de la location de véhicules.
 * Compiler : javac -d bin src/DemoPOO.java     Lancer : java -cp bin DemoPOO
 */

// ===== 1. INTERFACE : un contrat (ce que la classe DOIT savoir faire) =====
interface Facturable {
    double TVA = 16.0;                 // constante (implicitement public static final)
    double calculerPrix(int heures);   // méthode abstraite : pas de corps
}

// ===== 2. CLASSE ABSTRAITE : modèle commun, on ne peut pas faire "new Vehicule()" =====
abstract class Vehicule implements Facturable {

    // ENCAPSULATION : attributs privés, accès par getters/setters
    private final String immatriculation;
    private double prixHoraire;

    // Attribut STATIC : partagé par tous les objets (appartient à la classe)
    private static int nombreVehicules = 0;

    // CONSTRUCTEUR : même nom que la classe, pas de type de retour
    public Vehicule(String immatriculation, double prixHoraire) {
        this.immatriculation = immatriculation;   // this = l'objet courant
        setPrixHoraire(prixHoraire);
        nombreVehicules++;
    }

    public String getImmatriculation() { return immatriculation; }
    public double getPrixHoraire() { return prixHoraire; }

    public void setPrixHoraire(double prixHoraire) {
        if (prixHoraire <= 0) throw new IllegalArgumentException("Prix invalide");
        this.prixHoraire = prixHoraire;           // l'encapsulation protège la donnée
    }

    public static int getNombreVehicules() { return nombreVehicules; }

    // Méthode ABSTRAITE : chaque sous-classe doit la définir
    public abstract String getType();

    // Méthode concrète, héritée telle quelle (ou redéfinie)
    @Override
    public double calculerPrix(int heures) {
        return prixHoraire * heures;
    }

    // SURCHARGE (overloading) : même nom, paramètres différents -> choisi à la COMPILATION
    public double calculerPrix(int heures, double remisePourcent) {
        double brut = calculerPrix(heures);       // appel polymorphe !
        return brut - brut * remisePourcent / 100;
    }

    // Redéfinition de toString() héritée de Object
    @Override
    public String toString() {
        return getType() + " [" + immatriculation + ", " + prixHoraire + " $/h]";
    }
}

// ===== 3. HÉRITAGE : Voiture EST UN Vehicule =====
class Voiture extends Vehicule {
    private final int nbPlaces;

    public Voiture(String immat, double prixHoraire, int nbPlaces) {
        super(immat, prixHoraire);                // appel du constructeur parent (1re ligne)
        this.nbPlaces = nbPlaces;
    }

    @Override
    public String getType() { return "Voiture " + nbPlaces + " places"; }
    // calculerPrix(int) n'est PAS redéfinie : on garde celle de Vehicule
}

class Camion extends Vehicule {
    private final double chargeTonnes;

    public Camion(String immat, double prixHoraire, double chargeTonnes) {
        super(immat, prixHoraire);
        this.chargeTonnes = chargeTonnes;
    }

    @Override
    public String getType() { return "Camion " + chargeTonnes + " t"; }

    // REDÉFINITION (overriding) : même signature, comportement différent
    @Override
    public double calculerPrix(int heures) {
        return super.calculerPrix(heures) + 25;   // super. = version du parent + frais fixes
    }

    public double getChargeTonnes() { return chargeTonnes; }
}

// "final" : la classe Moto ne peut pas avoir de sous-classe
final class Moto extends Vehicule {
    public Moto(String immat, double prixHoraire) { super(immat, prixHoraire); }

    @Override
    public String getType() { return "Moto"; }

    @Override
    public double calculerPrix(int heures) {
        return Math.max(super.calculerPrix(heures), 10);   // minimum 10 $
    }
}

// ===== 4. PROGRAMME PRINCIPAL =====
public class DemoPOO {
    public static void main(String[] args) {
        // Vehicule v = new Vehicule("X", 5);   // ERREUR : classe abstraite

        // POLYMORPHISME : variable de type parent, objet de type enfant
        List<Vehicule> parc = new ArrayList<>();
        parc.add(new Voiture("KN-123", 20, 5));
        parc.add(new Camion("KN-456", 50, 3.5));
        parc.add(new Moto("KN-789", 3));

        System.out.println("--- Polymorphisme (liaison dynamique) : 2 heures ---");
        for (Vehicule v : parc) {
            // Le MÊME appel exécute une méthode DIFFÉRENTE selon le type RÉEL de l'objet
            System.out.printf("%-35s -> %.2f $%n", v, v.calculerPrix(2));
        }

        System.out.println("\n--- Surcharge : calculerPrix(heures, remise) avec 11 % ---");
        for (Vehicule v : parc) {
            System.out.printf("%-35s -> %.2f $%n", v.getType(), v.calculerPrix(2, 11));
        }

        System.out.println("\n--- Interface comme type ---");
        Facturable f = new Voiture("KN-000", 10, 2);
        System.out.println("Facturable 3 h : " + f.calculerPrix(3) + " $ (TVA = " + Facturable.TVA + " %)");

        System.out.println("\n--- instanceof et cast (downcasting) ---");
        for (Vehicule v : parc) {
            if (v instanceof Camion) {
                Camion c = (Camion) v;              // on « redescend » pour accéder à getChargeTonnes()
                System.out.println(v.getImmatriculation() + " charge : " + c.getChargeTonnes() + " t");
            }
        }

        System.out.println("\n--- static ---");
        System.out.println("Véhicules créés : " + Vehicule.getNombreVehicules());

        System.out.println("\n--- Encapsulation ---");
        try {
            parc.get(0).setPrixHoraire(-5);
        } catch (IllegalArgumentException e) {
            System.out.println("Refusé par le setter : " + e.getMessage());
        }
    }
}
