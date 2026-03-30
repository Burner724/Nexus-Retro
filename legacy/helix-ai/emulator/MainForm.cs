using System;
using System.Windows.Forms;

namespace HelixEmulator
{
    public class MainForm : Form
    {
        private Button loadRomButton;
        private OpenFileDialog openFileDialog;
        private PictureBox videoBox;

        public MainForm()
        {
            this.Text = "Helix Retro Emulator";
            this.Width = 800;
            this.Height = 600;

            loadRomButton = new Button { Text = "Load ROM", Dock = DockStyle.Top };
            loadRomButton.Click += LoadRomButton_Click;
            this.Controls.Add(loadRomButton);

            videoBox = new PictureBox { Dock = DockStyle.Fill, BackColor = System.Drawing.Color.Black };
            this.Controls.Add(videoBox);

            openFileDialog = new OpenFileDialog
            {
                Filter = "ROM Files (*.gba;*.gbc;*.sfc;*.smc;*.n64)|*.gba;*.gbc;*.sfc;*.smc;*.n64|All Files (*.*)|*.*"
            };
        }

        private void LoadRomButton_Click(object sender, EventArgs e)
        {
            if (openFileDialog.ShowDialog() == DialogResult.OK)
            {
                string romPath = openFileDialog.FileName;
                // TODO: Load and run the ROM using Libretro core
                MessageBox.Show($"Selected ROM: {romPath}\n(Emulator integration coming next)");
            }
        }
    }
}
