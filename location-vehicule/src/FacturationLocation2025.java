import javax.swing.*;
import java.awt.*;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;

/**
 * Examen 2025-2026 : Facturation de location
 * Programmation événementielle : la classe écoute les clics des boutons (ActionListener).
 * Remise : 11 % pour « Privilégié », 5 % pour « Autres ».
 */
public class FacturationLocation2025 extends JFrame implements ActionListener {

    private static final double REMISE_PRIVILEGIE = 11;
    private static final double REMISE_AUTRES = 5;

    // Zones de saisie
    private final JTextField txtPrixHoraire = new JTextField(10);
    private final JTextField txtNbHeures = new JTextField(10);
    private final JRadioButton rbPrivilegie = new JRadioButton("Privilégié");
    private final JRadioButton rbAutres = new JRadioButton("Autres");
    private final ButtonGroup groupeCategorie = new ButtonGroup();

    // Zones de résultat (non modifiables)
    private final JTextField txtPrixBrut = new JTextField(10);
    private final JTextField txtReduction = new JTextField(10);
    private final JTextField txtPrixNet = new JTextField(10);

    // Boutons
    private final JButton btnPrixNet = new JButton("Prix Net");
    private final JButton btnAnnuler = new JButton("Annuler");
    private final JButton btnFermer = new JButton("Fermer");

    public FacturationLocation2025() {
        super("Facturation de location");
        setDefaultCloseOperation(EXIT_ON_CLOSE);

        groupeCategorie.add(rbPrivilegie);
        groupeCategorie.add(rbAutres);
        rbPrivilegie.setSelected(true);

        for (JTextField t : new JTextField[]{txtPrixBrut, txtReduction, txtPrixNet}) {
            t.setEditable(false);
            t.setHorizontalAlignment(JTextField.RIGHT);
        }

        // Panneau de saisie et de résultats
        JPanel panForm = new JPanel(new GridLayout(0, 2, 8, 8));
        panForm.setBorder(BorderFactory.createEmptyBorder(15, 15, 10, 15));
        panForm.add(new JLabel("Prix horaire :"));
        panForm.add(txtPrixHoraire);
        panForm.add(new JLabel("Nombre d'heures :"));
        panForm.add(txtNbHeures);
        panForm.add(new JLabel("Catégorie du client :"));
        JPanel panCategorie = new JPanel(new FlowLayout(FlowLayout.LEFT, 0, 0));
        panCategorie.add(rbPrivilegie);
        panCategorie.add(rbAutres);
        panForm.add(panCategorie);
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

        add(panForm, BorderLayout.CENTER);
        add(panBoutons, BorderLayout.SOUTH);
        pack();
        setResizable(false);
        setLocationRelativeTo(null);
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
        }
    }

    /** « Prix Net » : calcule et affiche le prix brut, la réduction et le prix net. */
    private void calculerPrixNet() {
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

        double prixBrut = prixHoraire * nbHeures;
        double taux = rbPrivilegie.isSelected() ? REMISE_PRIVILEGIE : REMISE_AUTRES;
        double reduction = prixBrut * taux / 100;
        double prixNet = prixBrut - reduction;

        txtPrixBrut.setText(String.format("%.2f", prixBrut));
        txtReduction.setText(String.format("%.2f", reduction));
        txtPrixNet.setText(String.format("%.2f", prixNet));
    }

    /** « Annuler » : réinitialise le formulaire. */
    private void annuler() {
        txtPrixHoraire.setText("");
        txtNbHeures.setText("");
        txtPrixBrut.setText("");
        txtReduction.setText("");
        txtPrixNet.setText("");
        rbPrivilegie.setSelected(true);
        txtPrixHoraire.requestFocus();
    }

    /** « Fermer » : quitte proprement l'application. */
    private void fermer() {
        dispose();
        System.exit(0);
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> new FacturationLocation2025().setVisible(true));
    }
}
