import javax.swing.*;
import javax.swing.table.DefaultTableModel;
import java.awt.*;
import java.io.FileWriter;
import java.io.IOException;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;

/**
 * Formulaire d'inscription d'un étudiant (Java Swing + MySQL).
 * Compiler : javac -cp lib/* -d bin src/*.java
 * Lancer   : java -cp "bin:lib/*" FormulaireEtudiant      (Windows : "bin;lib/*")
 */
public class FormulaireEtudiant extends JFrame {

    private static final DateTimeFormatter FORMAT_DATE =
            DateTimeFormatter.ofPattern("dd/MM/uuuu").withResolverStyle(ResolverStyle.STRICT);

    private final EtudiantDAO dao = new EtudiantDAO();

    private final JTextField txtMatricule = new JTextField(20);
    private final JTextField txtNom = new JTextField(20);
    private final JTextField txtPrenom = new JTextField(20);
    private final JTextField txtDateNaissance = new JTextField(20);
    private final JTextField txtEmail = new JTextField(20);
    private final JTextField txtTelephone = new JTextField(20);
    private final JRadioButton rbMasculin = new JRadioButton("Masculin");
    private final JRadioButton rbFeminin = new JRadioButton("Féminin");
    private final ButtonGroup groupeSexe = new ButtonGroup();
    private final JComboBox<String> cbFiliere = new JComboBox<>(new String[]{
            "-- Choisir --", "Informatique", "Mathématiques", "Physique",
            "Gestion", "Droit", "Médecine"});
    private final JComboBox<String> cbNiveau = new JComboBox<>(new String[]{
            "L1", "L2", "L3", "M1", "M2"});

    private final DefaultTableModel modele = new DefaultTableModel(
            new String[]{"ID", "Matricule", "Nom", "Prénom", "Date naiss.", "Sexe",
                    "Email", "Téléphone", "Filière", "Niveau"}, 0) {
        @Override
        public boolean isCellEditable(int row, int col) { return false; }
    };
    private final JTable table = new JTable(modele);

    public FormulaireEtudiant() {
        super("Formulaire Étudiant");
        setDefaultCloseOperation(EXIT_ON_CLOSE);
        setLayout(new BorderLayout(10, 10));

        groupeSexe.add(rbMasculin);
        groupeSexe.add(rbFeminin);
        txtDateNaissance.setToolTipText("Format : jj/mm/aaaa");

        add(creerPanneauFormulaire(), BorderLayout.WEST);
        add(new JScrollPane(table), BorderLayout.CENTER);

        // La colonne ID reste dans le modèle mais n'est pas affichée
        table.removeColumn(table.getColumnModel().getColumn(0));
        table.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
        table.getSelectionModel().addListSelectionListener(e -> {
            if (!e.getValueIsAdjusting()) chargerSelection();
        });

        rafraichir();

        setSize(1100, 450);
        setLocationRelativeTo(null);
    }

    private JPanel creerPanneauFormulaire() {
        JPanel champs = new JPanel(new GridBagLayout());
        champs.setBorder(BorderFactory.createTitledBorder("Informations de l'étudiant"));
        GridBagConstraints c = new GridBagConstraints();
        c.insets = new Insets(5, 5, 5, 5);
        c.anchor = GridBagConstraints.WEST;
        c.fill = GridBagConstraints.HORIZONTAL;

        JPanel panSexe = new JPanel(new FlowLayout(FlowLayout.LEFT, 0, 0));
        panSexe.add(rbMasculin);
        panSexe.add(rbFeminin);

        Object[][] lignes = {
                {"Matricule :", txtMatricule},
                {"Nom :", txtNom},
                {"Prénom :", txtPrenom},
                {"Date de naissance :", txtDateNaissance},
                {"Sexe :", panSexe},
                {"Email :", txtEmail},
                {"Téléphone :", txtTelephone},
                {"Filière :", cbFiliere},
                {"Niveau :", cbNiveau},
        };
        for (int i = 0; i < lignes.length; i++) {
            c.gridy = i;
            c.gridx = 0;
            champs.add(new JLabel((String) lignes[i][0]), c);
            c.gridx = 1;
            champs.add((Component) lignes[i][1], c);
        }

        JButton btnAjouter = new JButton("Ajouter");
        JButton btnModifier = new JButton("Modifier");
        JButton btnSupprimer = new JButton("Supprimer");
        JButton btnVider = new JButton("Vider");
        JButton btnExporter = new JButton("Exporter CSV");
        JButton btnActualiser = new JButton("Actualiser");

        btnAjouter.addActionListener(e -> ajouter());
        btnModifier.addActionListener(e -> modifier());
        btnSupprimer.addActionListener(e -> supprimer());
        btnVider.addActionListener(e -> vider());
        btnExporter.addActionListener(e -> exporterCsv());
        btnActualiser.addActionListener(e -> rafraichir());

        JPanel boutons = new JPanel(new GridLayout(0, 2, 5, 5));
        boutons.add(btnAjouter);
        boutons.add(btnModifier);
        boutons.add(btnSupprimer);
        boutons.add(btnVider);
        boutons.add(btnExporter);
        boutons.add(btnActualiser);

        JPanel panneau = new JPanel(new BorderLayout(5, 5));
        panneau.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 0));
        panneau.add(champs, BorderLayout.CENTER);
        panneau.add(boutons, BorderLayout.SOUTH);
        return panneau;
    }

    /** Vérifie les champs ; renvoie un message d'erreur ou null si tout est valide. */
    private String valider() {
        if (txtMatricule.getText().isBlank()) return "Le matricule est obligatoire.";
        if (txtNom.getText().isBlank()) return "Le nom est obligatoire.";
        if (txtPrenom.getText().isBlank()) return "Le prénom est obligatoire.";
        LocalDate date = lireDate();
        if (date == null) return "La date de naissance doit être une date valide au format jj/mm/aaaa.";
        if (date.isAfter(LocalDate.now())) return "La date de naissance ne peut pas être dans le futur.";
        if (!rbMasculin.isSelected() && !rbFeminin.isSelected())
            return "Veuillez choisir le sexe.";
        if (!txtEmail.getText().trim().matches("^[\\w.+-]+@[\\w-]+\\.[\\w.-]+$"))
            return "L'adresse email n'est pas valide.";
        if (!txtTelephone.getText().trim().matches("^\\+?[0-9 ]{8,15}$"))
            return "Le numéro de téléphone n'est pas valide.";
        if (cbFiliere.getSelectedIndex() == 0) return "Veuillez choisir une filière.";
        return null;
    }

    private LocalDate lireDate() {
        try {
            return LocalDate.parse(txtDateNaissance.getText().trim(), FORMAT_DATE);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private Etudiant lireFormulaire(int id) {
        return new Etudiant(
                id,
                txtMatricule.getText().trim(),
                txtNom.getText().trim().toUpperCase(),
                txtPrenom.getText().trim(),
                lireDate(),
                rbMasculin.isSelected() ? "M" : "F",
                txtEmail.getText().trim(),
                txtTelephone.getText().trim(),
                (String) cbFiliere.getSelectedItem(),
                (String) cbNiveau.getSelectedItem());
    }

    /** Recharge le tableau depuis la base de données. */
    private void rafraichir() {
        try {
            modele.setRowCount(0);
            for (Etudiant e : dao.listerTous()) {
                modele.addRow(new Object[]{
                        e.getId(), e.getMatricule(), e.getNom(), e.getPrenom(),
                        e.getDateNaissance().format(FORMAT_DATE), e.getSexe(), e.getEmail(),
                        e.getTelephone(), e.getFiliere(), e.getNiveau()});
            }
        } catch (SQLException ex) {
            erreurBase(ex);
        }
    }

    private int idSelectionne() {
        int ligne = table.getSelectedRow();
        return ligne < 0 ? -1 : (Integer) modele.getValueAt(table.convertRowIndexToModel(ligne), 0);
    }

    private void ajouter() {
        String erreur = valider();
        if (erreur != null) { erreur(erreur); return; }
        try {
            if (dao.matriculeExiste(txtMatricule.getText().trim(), -1)) {
                erreur("Ce matricule existe déjà."); return;
            }
            dao.ajouter(lireFormulaire(0));
            rafraichir();
            vider();
            JOptionPane.showMessageDialog(this, "Étudiant enregistré dans la base.");
        } catch (SQLException ex) {
            erreurBase(ex);
        }
    }

    private void modifier() {
        int id = idSelectionne();
        if (id < 0) { erreur("Sélectionnez un étudiant dans le tableau."); return; }
        String erreur = valider();
        if (erreur != null) { erreur(erreur); return; }
        try {
            if (dao.matriculeExiste(txtMatricule.getText().trim(), id)) {
                erreur("Ce matricule existe déjà."); return;
            }
            dao.modifier(lireFormulaire(id));
            rafraichir();
            vider();
            JOptionPane.showMessageDialog(this, "Étudiant modifié.");
        } catch (SQLException ex) {
            erreurBase(ex);
        }
    }

    private void supprimer() {
        int id = idSelectionne();
        if (id < 0) { erreur("Sélectionnez un étudiant dans le tableau."); return; }
        if (JOptionPane.showConfirmDialog(this, "Supprimer cet étudiant ?", "Confirmation",
                JOptionPane.YES_NO_OPTION) != JOptionPane.YES_OPTION) return;
        try {
            dao.supprimer(id);
            rafraichir();
            vider();
        } catch (SQLException ex) {
            erreurBase(ex);
        }
    }

    private void chargerSelection() {
        int ligne = table.getSelectedRow();
        if (ligne < 0) return;
        ligne = table.convertRowIndexToModel(ligne);
        txtMatricule.setText((String) modele.getValueAt(ligne, 1));
        txtNom.setText((String) modele.getValueAt(ligne, 2));
        txtPrenom.setText((String) modele.getValueAt(ligne, 3));
        txtDateNaissance.setText((String) modele.getValueAt(ligne, 4));
        if ("M".equals(modele.getValueAt(ligne, 5))) rbMasculin.setSelected(true);
        else rbFeminin.setSelected(true);
        txtEmail.setText((String) modele.getValueAt(ligne, 6));
        txtTelephone.setText((String) modele.getValueAt(ligne, 7));
        cbFiliere.setSelectedItem(modele.getValueAt(ligne, 8));
        cbNiveau.setSelectedItem(modele.getValueAt(ligne, 9));
    }

    private void vider() {
        for (JTextField t : new JTextField[]{txtMatricule, txtNom, txtPrenom,
                txtDateNaissance, txtEmail, txtTelephone}) t.setText("");
        groupeSexe.clearSelection();
        cbFiliere.setSelectedIndex(0);
        cbNiveau.setSelectedIndex(0);
        table.clearSelection();
        txtMatricule.requestFocus();
    }

    private void exporterCsv() {
        if (modele.getRowCount() == 0) { erreur("Aucun étudiant à exporter."); return; }
        JFileChooser fc = new JFileChooser();
        fc.setSelectedFile(new java.io.File("etudiants.csv"));
        if (fc.showSaveDialog(this) != JFileChooser.APPROVE_OPTION) return;
        try (PrintWriter pw = new PrintWriter(new FileWriter(fc.getSelectedFile(), StandardCharsets.UTF_8))) {
            StringBuilder entete = new StringBuilder();
            for (int c = 1; c < modele.getColumnCount(); c++) {
                if (c > 1) entete.append(';');
                entete.append(modele.getColumnName(c));
            }
            pw.println(entete);
            for (int r = 0; r < modele.getRowCount(); r++) {
                StringBuilder ligne = new StringBuilder();
                for (int c = 1; c < modele.getColumnCount(); c++) {
                    if (c > 1) ligne.append(';');
                    ligne.append(modele.getValueAt(r, c));
                }
                pw.println(ligne);
            }
            JOptionPane.showMessageDialog(this, "Export réussi : " + fc.getSelectedFile().getName());
        } catch (IOException ex) {
            erreur("Erreur lors de l'export : " + ex.getMessage());
        }
    }

    private void erreurBase(SQLException ex) {
        erreur("Erreur de base de données :\n" + ex.getMessage()
                + "\n\nVérifiez que MySQL est démarré, que le script sql/schema.sql a été exécuté"
                + "\net que db.properties contient le bon utilisateur et mot de passe.");
    }

    private void erreur(String message) {
        JOptionPane.showMessageDialog(this, message, "Erreur", JOptionPane.ERROR_MESSAGE);
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            try {
                UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName());
            } catch (Exception ignored) { }
            new FormulaireEtudiant().setVisible(true);
        });
    }
}
