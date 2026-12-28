import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Vérifie un document à partir de son code, en interrogeant l'application
 * « Administration commune » (qui doit être lancée).
 *
 * Utilisation : java java/VerifierDocument.java CODE [adresse]
 */
public class VerifierDocument {

    public static void main(String[] args) {
        if (args.length < 1 || !args[0].matches("[0-9A-Fa-f]{12}")) {
            System.out.println("Utilisation : java java/VerifierDocument.java CODE [adresse]");
            System.out.println("Le code compte 12 caractères (chiffres et lettres de A à F).");
            System.exit(2);
        }
        String adresse = args.length > 1 ? args[1] : "http://localhost:3000";
        try {
            HttpRequest requete = HttpRequest.newBuilder(URI.create(adresse + "/api/verifier"))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString("{\"code\":\"" + args[0] + "\"}"))
                    .build();
            HttpResponse<String> reponse = HttpClient.newHttpClient()
                    .send(requete, HttpResponse.BodyHandlers.ofString());

            if (reponse.statusCode() != 200) {
                System.out.println(valeur(reponse.body(), "erreur"));
                System.exit(1);
            }
            System.out.println("Document enregistré dans la base (démonstration)");
            System.out.println("Titre     : " + valeur(reponse.body(), "titre"));
            System.out.println("Commune   : " + valeur(reponse.body(), "commune"));
            System.out.println("Service   : " + valeur(reponse.body(), "service"));
            System.out.println("Référence : " + valeur(reponse.body(), "ref"));
        } catch (Exception e) {
            System.out.println("Impossible de joindre l'application à " + adresse + " : " + e.getMessage());
            System.exit(1);
        }
    }

    /** Lit un champ texte simple dans la réponse JSON (sans bibliothèque externe). */
    private static String valeur(String json, String champ) {
        Matcher m = Pattern.compile("\"" + champ + "\":\"((?:[^\"\\\\]|\\\\.)*)\"").matcher(json);
        return m.find() ? m.group(1).replace("\\\"", "\"") : "?";
    }
}
