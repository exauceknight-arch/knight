import javax.swing.*;
import javax.swing.table.DefaultTableModel;
import java.awt.*;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;
import java.sql.SQLException;
import java.time.format.DateTimeFormatter;

/**
 * Fenêtre de location COMMUNE aux deux examens (classe ABSTRAITE).
 * Les sous-classes LocationVehicule2024 et FacturationLocation2025 ne donnent que
 * leur barème et leurs catégories : tout le reste (interface, boutons, base MySQL) est HÉRITÉ.
 *
 * - HÉRITAGE      : FenetreLocation EST UNE JFrame.
 * - INTERFACE     : elle IMPLÉMENTE ActionListener (événementiel).
 * - POLYMORPHISME : getBareme() et creerCategories() sont appelées ici, mais c'est la version
 *                   de la sous-classe qui s'exécute ; de même categorie.calculerReduction().
 */
public abstract class FenetreLocation extends JFrame implements ActionListener {

    private static final DateTimeFormatter FORMAT_DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    /** Barème de l'examen, par exemple "2025-2026" (enregistré dans la base). */
    protected abstract String getBareme();

    /** Catégories de clients proposées, avec leurs taux de remise. */
    protected abstract CategorieClient[] creerCategories();

    private final CategorieClient[] categories;

    private final LocationDAO dao = new LocationDAO();

    // Zones de saisie
    private final JTextField txtClient = new JTextField(10);
    private final JTextField txtPrixHoraire = new JTextField(10);
    private final JTextField txtNbHeures = new JTextField(10);
    private final JComboBox<String> cbTypeVehicule = new JComboBox<>(new String[]{
            "-- Choisir --", "Voiture", "4x4 / SUV", "Minibus", "Camionnette", "Camion", "Moto"});
    private final JComboBox<CategorieClient> cbCategorie;   // contient des OBJETS, affichés par toString()

    // Zones de résultat (non modifiables)
    private final JTextField txtPrixBrut = new JTextField(10);
    private final JTextField txtReduction = new JTextField(10);
    private final JTextField txtPrixNet = new JTextField(10);

    // Boutons
    private final JButton btnPrixNet = new JButton("Prix Net");
    private final JButton btnAnnuler = new JButton("Annuler");
    private final JButton btnFermer = new JButton("Fermer");
    private final JButton btnSupprimer = new JButton("Supprimer la location");

    // Historique lu depuis la base (la colonne 0, ID, est cachée)
    private final DefaultTableModel modele = new DefaultTableModel(new String[]{
            "ID", "Date", "Client", "Véhicule", "Catégorie", "Prix/h", "Heures", "Brut", "Réduction", "Net"}, 0) {
        @Override
        public boolean isCellEditable(int row, int col) { return false; }
    };
    private final JTable table = new JTable(modele);

    protected FenetreLocation(String titre) {
        super(titre);
        setDefaultCloseOperation(EXIT_ON_CLOSE);

        categories = creerCategories();          // appel POLYMORPHE : version de la sous-classe
        cbCategorie = new JComboBox<>(categories);
        cbCategorie.setSelectedIndex(0);

        for (JTextField t : new JTextField[]{txtPrixBrut, txtReduction, txtPrixNet}) {
            t.setEditable(false);
            t.setHorizontalAlignment(JTextField.RIGHT);
        }

        // Panneau de saisie et de résultats
        JPanel panForm = new JPanel(new GridLayout(0, 2, 8, 8));
        panForm.setBorder(BorderFactory.createEmptyBorder(15, 15, 10, 15));
        panForm.add(new JLabel("Nom du client :"));
        panForm.add(txtClient);
        panForm.add(new JLabel("Type de véhicule :"));
        panForm.add(cbTypeVehicule);
        panForm.add(new JLabel("Prix horaire :"));
        panForm.add(txtPrixHoraire);
        panForm.add(new JLabel("Nombre d'heures :"));
        panForm.add(txtNbHeures);
        panForm.add(new JLabel("Catégorie du client :"));
        panForm.add(cbCategorie);
        panForm.add(new JLabel("Prix brut :"));
        panForm.add(txtPrixBrut);
        panForm.add(new JLabel("Réduction :"));
        panForm.add(txtReduction);
        panForm.add(new JLabel("Prix net :"));
        panForm.add(txtPrixNet);

        // Panneau des boutons
        JPanel panBoutons = new JPanel(new FlowLayout(FlowLayout.CENTER, 10, 10));
        panBoutons.add(btnPrixNet);
        panBoutons.add(btnAnnuler);
        panBoutons.add(btnFermer);

        // Abonnement des boutons à l'écouteur (this)
        btnPrixNet.addActionListener(this);
        btnAnnuler.addActionListener(this);
        btnFermer.addActionListener(this);
        btnSupprimer.addActionListener(this);

        // Panneau de l'historique
        table.removeColumn(table.getColumnModel().getColumn(0));
        table.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
        table.getColumnModel().getColumn(0).setPreferredWidth(120); // Date
        JPanel panHistorique = new JPanel(new BorderLayout(5, 5));
        panHistorique.setBorder(BorderFactory.createTitledBorder("Historique des locations (MySQL)"));
        panHistorique.add(new JScrollPane(table), BorderLayout.CENTER);
        JPanel panSupprimer = new JPanel(new FlowLayout(FlowLayout.RIGHT));
        panSupprimer.add(btnSupprimer);
        panHistorique.add(panSupprimer, BorderLayout.SOUTH);

        JPanel panGauche = new JPanel(new BorderLayout());
        panGauche.add(panForm, BorderLayout.NORTH);
        panGauche.add(panBoutons, BorderLayout.SOUTH);

        add(panGauche, BorderLayout.WEST);
        add(panHistorique, BorderLayout.CENTER);
        setSize(1000, 380);
        setLocationRelativeTo(null);

        rafraichir();
    }

    /** Méthode appelée à chaque clic sur un bouton. */
    @Override
    public void actionPerformed(ActionEvent e) {
        Object source = e.getSource();
        if (source == btnPrixNet) {
            calculerPrixNet();
        } else if (source == btnAnnuler) {
            annuler();
        } else if (source == btnFermer) {
            fermer();
        } else if (source == btnSupprimer) {
            supprimer();
        }
    }

    /** « Prix Net » : calcule, affiche, puis enregistre la location dans la base. */
    private void calculerPrixNet() {
        String client = txtClient.getText().trim();
        if (client.isEmpty()) {
            JOptionPane.showMessageDialog(this, "Saisissez le nom du client.",
                    "Erreur de saisie", JOptionPane.ERROR_MESSAGE);
            return;
        }
        if (cbTypeVehicule.getSelectedIndex() == 0) {
            JOptionPane.showMessageDialog(this, "Choisissez le type de véhicule.",
                    "Erreur de saisie", JOptionPane.ERROR_MESSAGE);
            return;
        }
        String typeVehicule = (String) cbTypeVehicule.getSelectedItem();
        double prixHoraire;
        double nbHeures;
        try {
            prixHoraire = Double.parseDouble(txtPrixHoraire.getText().trim().replace(',', '.'));
            nbHeures = Double.parseDouble(txtNbHeures.getText().trim().replace(',', '.'));
        } catch (NumberFormatException ex) {
            JOptionPane.showMessageDialog(this, "Saisissez des nombres valides.",
                    "Erreur de saisie", JOptionPane.ERROR_MESSAGE);
            return;
        }
        if (prixHoraire <= 0 || nbHeures <= 0) {
            JOptionPane.showMessageDialog(this, "Le prix et le nombre d'heures doivent être positifs.",
                    "Erreur de saisie", JOptionPane.ERROR_MESSAGE);
            return;
        }

        // POLYMORPHISME : la variable est de type CategorieClient, mais l'objet réel est
        // un ClientPrivilegie ou un ClientAutres -> chacun calcule à sa manière.
        CategorieClient categorie = (CategorieClient) cbCategorie.getSelectedItem();
        double prixBrut = arrondir(prixHoraire * nbHeures);
        double reduction = categorie.calculerReduction(prixBrut);
        double prixNet = categorie.calculerPrixNet(prixBrut);

        txtPrixBrut.setText(String.format("%.2f", prixBrut));
        txtReduction.setText(String.format("%.2f", reduction));
        txtPrixNet.setText(String.format("%.2f", prixNet));

        // Enregistrement dans MySQL
        Location location = new Location(0, getBareme(), client, typeVehicule,
                categorie.getCode(), prixHoraire, nbHeures, categorie.getTauxRemise(),
                prixBrut, reduction, prixNet, null);
        try {
            dao.ajouter(location);
            rafraichir();
        } catch (SQLException ex) {
            erreurBase(ex);
        }
    }

    /** Retrouve le libellé d'une catégorie à partir du code lu dans la base. */
    private String libelleCategorie(String code) {
        for (CategorieClient c : categories) {
            if (c.getCode().equals(code)) return c.getLibelle();
        }
        return code;
    }

    /** Arrondit au centime (ainsi brut - réduction = net exactement). */
    private static double arrondir(double montant) {
        return Math.round(montant * 100) / 100.0;
    }

    /** Recharge l'historique depuis la base. */
    private void rafraichir() {
        try {
            modele.setRowCount(0);
            for (Location l : dao.listerParBareme(getBareme())) {
                modele.addRow(new Object[]{
                        l.getId(), l.getDateLocation().format(FORMAT_DATE), l.getClient(),
                        l.getTypeVehicule(),
                        libelleCategorie(l.getCategorie()),
                        String.format("%.2f", l.getPrixHoraire()),
                        String.format("%.2f", l.getNbHeures()), String.format("%.2f", l.getPrixBrut()),
                        String.format("%.2f", l.getReduction()), String.format("%.2f", l.getPrixNet())});
            }
        } catch (SQLException ex) {
            erreurBase(ex);
        }
    }

    /** Supprime de la base la location sélectionnée dans l'historique. */
    private void supprimer() {
        int ligne = table.getSelectedRow();
        if (ligne < 0) {
            JOptionPane.showMessageDialog(this, "Sélectionnez une location dans l'historique.");
            return;
        }
        int id = (Integer) modele.getValueAt(table.convertRowIndexToModel(ligne), 0);
        if (JOptionPane.showConfirmDialog(this, "Supprimer cette location ?", "Confirmation",
                JOptionPane.YES_NO_OPTION) != JOptionPane.YES_OPTION) return;
        try {
            dao.supprimer(id);
            rafraichir();
        } catch (SQLException ex) {
            erreurBase(ex);
        }
    }

    private void erreurBase(SQLException ex) {
        JOptionPane.showMessageDialog(this, "Erreur de base de données :\n" + ex.getMessage()
                        + "\n\nVérifiez que MySQL est démarré, que sql/schema.sql a été exécuté"
                        + "\net que db.properties contient le bon utilisateur et mot de passe.",
                "Base de données", JOptionPane.ERROR_MESSAGE);
    }

    /** « Annuler » : réinitialise le formulaire. */
    private void annuler() {
        txtClient.setText("");
        cbTypeVehicule.setSelectedIndex(0);
        txtPrixHoraire.setText("");
        txtNbHeures.setText("");
        txtPrixBrut.setText("");
        txtReduction.setText("");
        txtPrixNet.setText("");
        cbCategorie.setSelectedIndex(0);
        table.clearSelection();
        txtClient.requestFocus();
    }

    /** « Fermer » : quitte proprement l'application. */
    private void fermer() {
        dispose();
        System.exit(0);
    }
}
