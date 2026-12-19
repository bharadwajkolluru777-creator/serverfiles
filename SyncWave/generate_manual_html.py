import os
import base64
import subprocess

WORKSPACE = r'c:\Users\Bharadwaj\OneDrive\Desktop\projects\SyncWave'
ARTIFACT_DIR = r'C:\Users\Bharadwaj\.gemini\antigravity\brain\9453651c-29c5-4f2b-8e2a-a1adcf2c6229'
MEDIA_DIR = os.path.join(ARTIFACT_DIR, 'manual_media')
EXTRACTED_DIR = os.path.join(ARTIFACT_DIR, 'extracted')
COLLEGE_LOGO_PATH = os.path.join(EXTRACTED_DIR, 'college_logo.png')

def b64_img(path):
    if not os.path.exists(path):
        return ""
    ext = os.path.splitext(path)[1].lower()
    mime = 'image/jpeg' if ext in ['.jpg', '.jpeg'] else 'image/png'
    with open(path, 'rb') as f:
        return f"data:{mime};base64," + base64.b64encode(f.read()).decode('utf-8')

logo_b64 = b64_img(COLLEGE_LOGO_PATH)

def get_media_b64(fname):
    return b64_img(os.path.join(MEDIA_DIR, fname))

images_map = {
    'IMAGE_LOGO': logo_b64,
    'IMG_10_JPEG': get_media_b64('image10.jpeg'),
    'IMG_14_PNG': get_media_b64('image14.png'),
    'IMG_16_PNG': get_media_b64('image16.png'),
    'IMG_29_PNG': get_media_b64('image29.png'),
    'IMG_34_PNG': get_media_b64('image34.png'),
    'IMG_39_PNG': get_media_b64('image39.png'),
    'IMG_43_PNG': get_media_b64('image43.png'),
    'IMG_48_PNG': get_media_b64('image48.png'),
    'IMG_49_PNG': get_media_b64('image49.png'),
    'IMG_51_PNG': get_media_b64('image51.png'),
    'IMG_53_JPEG': get_media_b64('image53.jpeg'),
    'IMG_55_JPEG': get_media_b64('image55.jpeg'),
    'IMG_57_PNG': get_media_b64('image57.png'),
    'IMG_59_PNG': get_media_b64('image59.png'),
    'IMG_61_PNG': get_media_b64('image61.png'),
    'IMG_63_PNG': get_media_b64('image63.png'),
    'IMG_65_JPG': get_media_b64('image65.jpg'),
    'IMG_66_JPG': get_media_b64('image66.jpg'),
    'IMG_67_JPG': get_media_b64('image67.jpg'),
    'IMG_68_JPEG': get_media_b64('image68.jpeg'),
    'IMG_70_JPG': get_media_b64('image70.jpg'),
}

html_template = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>PCB Designing Lab Manual & Observation Book</title>
<style>
  @page {
    size: A4;
    margin: 14mm 14mm 14mm 14mm;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body {
    font-family: 'Times New Roman', Times, serif;
    font-size: 11pt;
    line-height: 1.42;
    color: #111827;
    margin: 0;
    padding: 0;
    background-color: #fff;
  }
  
  .page-break {
    page-break-before: always;
    break-before: page;
  }
  
  .cover-page {
    min-height: 94vh;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    text-align: center;
    border: 3px double #1e3a8a;
    padding: 25px 20px;
    margin: 0;
  }
  
  .cover-header h1 {
    font-size: 18pt;
    font-weight: bold;
    color: #0f172a;
    text-transform: uppercase;
    margin: 0 0 4px 0;
    letter-spacing: 0.5px;
  }
  .cover-header h2 {
    font-size: 11pt;
    font-weight: normal;
    color: #374151;
    margin: 2px 0;
  }
  .cover-header .accreditation {
    font-size: 9.5pt;
    color: #b91c1c;
    font-weight: bold;
    margin: 3px 0 8px 0;
  }
  .cover-header .dept {
    font-size: 12.5pt;
    font-weight: bold;
    color: #1e3a8a;
    text-transform: uppercase;
    margin-top: 8px;
    border-bottom: 2px solid #1e3a8a;
    display: inline-block;
    padding-bottom: 2px;
  }
  
  .cover-logo {
    margin: 12px 0;
  }
  .cover-logo img {
    max-width: 160px;
    height: auto;
  }
  
  .cover-title {
    margin: 10px 0;
  }
  .cover-title .doc-type {
    font-size: 17pt;
    font-weight: bold;
    color: #1e3a8a;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 5px;
  }
  .cover-title .course-name {
    font-size: 14pt;
    font-weight: bold;
    color: #047857;
    margin-bottom: 3px;
  }
  .cover-title .course-code {
    font-size: 11pt;
    font-weight: 600;
    color: #4b5563;
  }
  
  .cover-student {
    background: #f8fafc;
    border: 1.5px solid #cbd5e1;
    border-radius: 6px;
    padding: 10px 20px;
    text-align: left;
    width: 85%;
    margin: 8px auto;
  }
  .cover-student table {
    width: 100%;
    border-collapse: collapse;
  }
  .cover-student td {
    padding: 3px 5px;
    font-size: 10.5pt;
  }
  .cover-student td.label {
    font-weight: bold;
    color: #1e293b;
    width: 38%;
  }
  .cover-student td.val {
    color: #0f172a;
    font-weight: 600;
  }
  
  .cover-footer {
    margin-top: 10px;
    font-size: 9.5pt;
    color: #374151;
  }
  
  /* Prelim Pages */
  .prelim-page {
    border: 2px solid #334155;
    padding: 25px 20px;
    min-height: 94vh;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .prelim-header {
    text-align: center;
    border-bottom: 1.5px solid #047857;
    padding-bottom: 6px;
    margin-bottom: 12px;
  }
  .prelim-header h2 {
    font-size: 14pt;
    color: #1e3a8a;
    margin: 0 0 3px 0;
    text-transform: uppercase;
  }
  .prelim-header p {
    margin: 2px 0;
    font-size: 9pt;
    color: #475569;
  }
  .prelim-title {
    text-align: center;
    font-size: 15pt;
    font-weight: bold;
    text-decoration: underline;
    margin: 15px 0 12px 0;
    color: #0f172a;
  }
  .prelim-body {
    font-size: 11pt;
    line-height: 1.65;
    text-align: justify;
    color: #1e293b;
  }
  .signature-grid {
    display: flex;
    justify-content: space-between;
    margin-top: 30px;
  }
  .sig-block {
    text-align: center;
    font-size: 9.5pt;
    font-weight: bold;
    color: #1e293b;
  }
  .sig-line {
    margin-top: 35px;
    border-top: 1px dashed #475569;
    padding-top: 3px;
    font-weight: normal;
  }
  
  /* Tables */
  table.data-table {
    width: 100%;
    border-collapse: collapse;
    margin: 10px 0;
    font-size: 9.5pt;
  }
  table.data-table th, table.data-table td {
    border: 1px solid #94a3b8;
    padding: 5px 7px;
    text-align: left;
  }
  table.data-table th {
    background-color: #047857;
    color: white;
    font-weight: bold;
    text-align: center;
  }
  table.data-table tr:nth-child(even) {
    background-color: #f8fafc;
  }
  
  /* Experiment Pages */
  .exp-container {
    margin-bottom: 20px;
  }
  .exp-header {
    background: linear-gradient(90deg, #1e3a8a, #047857);
    color: white;
    padding: 6px 10px;
    border-radius: 4px;
    margin-top: 10px;
    margin-bottom: 10px;
  }
  .exp-header, .section-h3, h2, h3 { page-break-after: avoid; break-after: avoid; }
  .exp-header h2 {
    margin: 0;
    font-size: 12.5pt;
    font-weight: bold;
    text-transform: uppercase;
  }
  .exp-meta {
    display: flex;
    justify-content: space-between;
    font-size: 9pt;
    margin-top: 2px;
    opacity: 0.95;
  }
  
  .section-h3 {
    font-size: 10.5pt;
    font-weight: bold;
    color: #1e3a8a;
    margin: 8px 0 3px 0;
    text-transform: uppercase;
    border-left: 3px solid #047857;
    padding-left: 6px;
  }
  
  p, li {
    text-align: justify;
    font-size: 10pt;
    margin: 3px 0;
  }
  ol, ul {
    margin: 3px 0 6px 16px;
    padding: 0;
  }
  li {
    margin-bottom: 2px;
  }
  
  .figure-box {
    text-align: center;
    margin: 8px auto;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .figure-box img {
    max-width: 95%;
    max-height: 270px;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 3px;
    background: #fff;
  }
  .figure-box .caption {
    font-size: 8.5pt;
    font-style: italic;
    color: #475569;
    margin-top: 2px;
    font-weight: 600;
  }
  
  /* Result & Observation Box */
  .observation-box {
    border: 2px dashed #047857;
    background: #f0fdf4;
    border-radius: 6px;
    padding: 10px;
    margin: 10px 0 8px 0;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .observation-box .obs-title {
    font-size: 10.5pt;
    font-weight: bold;
    color: #065f46;
    text-transform: uppercase;
    margin-bottom: 5px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1.5px solid #a7f3d0;
    padding-bottom: 3px;
  }
  .screenshot-frame {
    border: 1.5px dashed #94a3b8;
    background: #ffffff;
    min-height: 140px;
    border-radius: 4px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    color: #64748b;
    font-size: 9pt;
    margin: 6px 0;
    padding: 8px;
    text-align: center;
  }
  .screenshot-frame .icon {
    font-size: 18pt;
    margin-bottom: 3px;
    color: #047857;
  }
  .obs-footer {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    margin-top: 8px;
    padding-top: 6px;
    border-top: 1px dotted #cbd5e1;
    font-size: 9pt;
    font-weight: bold;
    color: #334155;
  }
</style>
</head>
<body>

<!-- PAGE 1: COVER PAGE -->
<div class="cover-page">
  <div class="cover-header">
    <h1>Gayatri Vidya Parishad College of Engineering</h1>
    <h2>(Autonomous)</h2>
    <p>Approved by AICTE, Affiliated to Andhra University / JNTUK</p>
    <div class="accreditation">Accredited by NBA & NAAC with "A++" Grade</div>
    <p>Madhurawada, Visakhapatnam – 530048, Andhra Pradesh</p>
    <div class="dept">Department of Electronics and Communication Engineering</div>
  </div>

  <div class="cover-logo">
    <img src="IMAGE_LOGO" alt="GVPCOE Logo">
  </div>

  <div class="cover-title">
    <div class="doc-type">Lab Observation & Manual</div>
    <div class="course-name">Skill Based Lab Elective: PCB Designing</div>
    <div class="course-code">Course Code: 20EC11S2 | B.Tech. III Semester</div>
  </div>

  <div class="cover-student">
    <table>
      <tr>
        <td class="label">Name of the Student:</td>
        <td class="val">KOLLURU RAMA DATTA BHARADWAJ</td>
      </tr>
      <tr>
        <td class="label">Roll Number:</td>
        <td class="val">325103312115</td>
      </tr>
      <tr>
        <td class="label">Program & Branch:</td>
        <td class="val">B.Tech - Electronics and Communication Engineering</td>
      </tr>
      <tr>
        <td class="label">Academic Batch:</td>
        <td class="val">2025 – 2029</td>
      </tr>
    </table>
  </div>

  <div class="cover-footer">
    <p><strong>GAYATRI VIDYA PARISHAD COLLEGE OF ENGINEERING (AUTONOMOUS)</strong></p>
    <p>Madhurawada, Visakhapatnam - 530048</p>
  </div>
</div>

<!-- PAGE 2: CERTIFICATE -->
<div class="page-break"></div>
<div class="prelim-page">
  <div class="prelim-header">
    <h2>Gayatri Vidya Parishad College of Engineering (Autonomous)</h2>
    <p>Approved by AICTE & Affiliated to Andhra University, Visakhapatnam from 2022-23 (Affiliated to JNTUK upto 2021-22)</p>
    <p><strong>Accredited by NAAC at 'A++' Grade | Accredited by NBA</strong></p>
    <p>Madhurawada, Visakhapatnam - 530048</p>
    <p style="font-weight: bold; color: #1e3a8a; margin-top: 4px;">DEPARTMENT OF ELECTRONICS AND COMMUNICATION ENGINEERING</p>
  </div>

  <div class="prelim-title">CERTIFICATE</div>

  <div class="prelim-body">
    <p>This is to certify that this is a bonafide record of the practical work carried out in the <strong>PCB Designing Laboratory (Course Code: 20EC11S2)</strong> by <strong>KOLLURU RAMA DATTA BHARADWAJ</strong>, bearing Roll No.: <strong>325103312115</strong>, a student of <strong>B.Tech. III Semester</strong> in <strong>Electronics and Communication Engineering</strong> at Gayatri Vidya Parishad College of Engineering (Autonomous), Visakhapatnam, during the academic session.</p>
    <p>The student has satisfactorily completed all prescribed experiments in electronic circuit schematic capture, component footprint mapping, PCB layout routing, Design Rule Checking (DRC), Gerber generation, fabrication, soldering, and hardware testing as per the curriculum regulations.</p>
  </div>

  <div>
    <div class="signature-grid">
      <div class="sig-block">
        <br><br>
        <div class="sig-line">Faculty In-Charge / Coordinator<br>(Dept. of ECE)</div>
      </div>
      <div class="sig-block">
        <strong>Dr. N. Deepika Rani</strong><br>
        Professor & Head<br>
        <div class="sig-line">Head of the Department (ECE)</div>
      </div>
    </div>

    <div style="margin-top: 30px; border: 1px solid #cbd5e1; border-radius: 4px; padding: 10px;">
      <div style="font-weight: bold; font-size: 9.5pt; color: #1e3a8a; margin-bottom: 6px;">INTERNAL / EXTERNAL EXAMINATION PANEL</div>
      <table style="width: 100%; font-size: 9pt;">
        <tr>
          <td style="width: 33%;">1. Examiner 1: ____________________</td>
          <td style="width: 33%;">Signature: ____________________</td>
          <td style="width: 33%;">Date: ____________</td>
        </tr>
        <tr>
          <td>2. Examiner 2: ____________________</td>
          <td>Signature: ____________________</td>
          <td>Date: ____________</td>
        </tr>
      </table>
    </div>
  </div>
</div>

<!-- PAGE 3: ACKNOWLEDGEMENT -->
<div class="page-break"></div>
<div class="prelim-page">
  <div class="prelim-header">
    <h2>Gayatri Vidya Parishad College of Engineering (Autonomous)</h2>
    <p>Department of Electronics and Communication Engineering</p>
  </div>

  <div class="prelim-title">ACKNOWLEDGEMENT</div>

  <div class="prelim-body">
    <p>I would like to express my sincere gratitude to our respected Principal, <strong>Dr. A.B. Koteswara Rao</strong>, for providing excellent laboratory infrastructure, state-of-the-art EDA software tools, and an encouraging academic environment.</p>

    <p>I convey my deep sense of gratitude to <strong>Dr. N. Deepika Rani</strong>, Professor & Head of the Department of Electronics and Communication Engineering, for her invaluable guidance, encouragement, and continuous administrative and academic support throughout the duration of this course.</p>

    <p>I wish to express my heartfelt thanks to our <strong>Course Coordinator and Lab Faculty In-Charge</strong> for their meticulous instruction, insightful supervision, and constant encouragement during the execution of all schematic design, PCB layout routing, fabrication, and hardware testing experiments.</p>

    <p>I also extend my sincere thanks to the technical and non-teaching laboratory staff of the ECE Department for their active cooperation and assistance in handling the PCB fabrication and testing equipment.</p>

    <p>Finally, I thank my parents and fellow batchmates for their continuous support and cooperation throughout the completion of this lab manual and observation record.</p>
  </div>

  <div style="text-align: right; margin-top: 40px;">
    <p><strong>KOLLURU RAMA DATTA BHARADWAJ</strong></p>
    <p>Roll No: 325103312115</p>
    <p>B.Tech. III Semester, ECE</p>
    <p>GVP College of Engineering (Autonomous)</p>
  </div>
</div>

<!-- PAGE 4: DECLARATION BY STUDENT -->
<div class="page-break"></div>
<div class="prelim-page">
  <div class="prelim-header">
    <h2>Gayatri Vidya Parishad College of Engineering (Autonomous)</h2>
    <p>Department of Electronics and Communication Engineering</p>
  </div>

  <div class="prelim-title">DECLARATION BY STUDENT</div>

  <div class="prelim-body">
    <p>I, the undersigned, solemnly declare that this <strong>Lab Observation Book & Manual</strong> for <strong>PCB Designing (Course Code: 20EC11S2)</strong> is a genuine and bonafide record of practical work carried out by me during the academic course of study for the partial fulfillment of the requirements for the award of the degree of <strong>Bachelor of Technology in Electronics and Communication Engineering</strong> at Gayatri Vidya Parishad College of Engineering (Autonomous), Visakhapatnam.</p>

    <p>I further declare that:</p>
    <ol style="margin-left: 20px; line-height: 1.7;">
      <li>All schematics, netlists, footprint mappings, board track routings, design rule checks, Gerber files, and fabrication observations presented herein were personally executed and verified by me using eSim / KiCad and laboratory hardware.</li>
      <li>The recorded observations, simulation waveforms, hardware measurements, and design files are authentic to the best of my knowledge and belief.</li>
      <li>This laboratory work has not been submitted previously to any other institution or university for the award of any degree or diploma.</li>
    </ol>
  </div>

  <div style="display: flex; justify-content: space-between; margin-top: 50px;">
    <div>
      <p><strong>Place:</strong> Visakhapatnam</p>
      <p><strong>Date:</strong> ________________</p>
    </div>
    <div style="text-align: center;">
      <br><br>
      <div style="border-top: 1px dashed #334155; padding-top: 4px; width: 220px;">
        <strong>Signature of the Student</strong><br>
        KOLLURU RAMA DATTA BHARADWAJ<br>
        Roll No: 325103312115
      </div>
    </div>
  </div>
</div>

<!-- PAGE 5: TABLE OF CONTENTS / INDEX -->
<div class="page-break"></div>
<div style="border: 2px solid #334155; padding: 20px 18px; min-height: 94vh;">
  <div style="text-align: center; margin-bottom: 12px;">
    <h2 style="color: #1e3a8a; text-transform: uppercase; margin: 0 0 3px 0; font-size: 14pt;">Gayatri Vidya Parishad College of Engineering (Autonomous)</h2>
    <h3 style="color: #047857; margin: 0 0 3px 0; text-transform: uppercase; font-size: 11pt;">Department of Electronics and Communication Engineering</h3>
    <h3 style="text-decoration: underline; margin: 8px 0; font-size: 12pt;">LAB RECORD INDEX / TABLE OF CONTENTS</h3>
    <p style="font-size: 9.5pt; color: #4b5563; margin: 2px 0;"><strong>Course:</strong> PCB Designing (20EC11S2) | <strong>Student:</strong> Kolluru Rama Datta Bharadwaj (325103312115)</p>
  </div>

  <table class="data-table">
    <thead>
      <tr>
        <th style="width: 6%;">Exp.<br>No.</th>
        <th style="width: 11%;">Date</th>
        <th style="width: 46%;">Name of the Experiment</th>
        <th style="width: 8%;">Page<br>No.</th>
        <th style="width: 14%;">Marks /<br>Grade</th>
        <th style="width: 15%;">Faculty<br>Signature</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="text-align: center; font-weight: bold;">1</td>
        <td style="text-align: center;">__________</td>
        <td>Introduction to PCB and EDA Tools (eSim & KiCad Suite)</td>
        <td style="text-align: center;">6</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">2</td>
        <td style="text-align: center;">__________</td>
        <td>Schematic Creation and Simulation of RC Circuit</td>
        <td style="text-align: center;">8</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">3</td>
        <td style="text-align: center;">__________</td>
        <td>Mapping Components of an Electronic Circuit (7805 Voltage Regulator)</td>
        <td style="text-align: center;">10</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">4</td>
        <td style="text-align: center;">__________</td>
        <td>Setting Parameters for PCB Design (Pcbnew Netlist & Board Outline)</td>
        <td style="text-align: center;">12</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">5</td>
        <td style="text-align: center;">__________</td>
        <td>Laying Tracks on PCB & Exporting to Gerber Format</td>
        <td style="text-align: center;">14</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">6</td>
        <td style="text-align: center;">__________</td>
        <td>PCB Design of a Common Emitter Amplifier (CEA)</td>
        <td style="text-align: center;">16</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">7</td>
        <td style="text-align: center;">__________</td>
        <td>PCB Layout Design of an Astable Multivibrator</td>
        <td style="text-align: center;">18</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">8</td>
        <td style="text-align: center;">__________</td>
        <td>Complete PCB Layout Design for 7805 Voltage Regulator</td>
        <td style="text-align: center;">20</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">9</td>
        <td style="text-align: center;">__________</td>
        <td>PCB Layout Design for Galvanic Isolation Circuit</td>
        <td style="text-align: center;">22</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">10</td>
        <td style="text-align: center;">__________</td>
        <td>Printing the Layout on the PCB (CopperCam & Photolithography)</td>
        <td style="text-align: center;">23</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">11</td>
        <td style="text-align: center;">__________</td>
        <td>Etching and Drilling on Printed Circuit Board</td>
        <td style="text-align: center;">25</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">12</td>
        <td style="text-align: center;">__________</td>
        <td>Soldering Process and Component Assembly on PCB</td>
        <td style="text-align: center;">26</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">13</td>
        <td style="text-align: center;">__________</td>
        <td>Testing of an Electronic Circuit on PCB - 1 (Astable Multivibrator)</td>
        <td style="text-align: center;">27</td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td style="text-align: center; font-weight: bold;">14</td>
        <td style="text-align: center;">__________</td>
        <td>Testing of an Electronic Circuit on PCB - 2 (Schmitt Trigger)</td>
        <td style="text-align: center;">29</td>
        <td></td>
        <td></td>
      </tr>
    </tbody>
  </table>

  <div style="margin-top: 30px; display: flex; justify-content: space-between; font-size: 9.5pt;">
    <div><strong>Signature of Student:</strong> ____________________</div>
    <div><strong>Signature of Staff In-Charge:</strong> ____________________</div>
  </div>
</div>

<!-- ==================== EXPERIMENTS CONTENT ==================== -->

<!-- EXPERIMENT 1 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 1: Introduction to PCB and EDA Tools</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To study and familiarize with the eSim open-source EDA tool suite, its architecture, schematic editor (Eeschema), footprint editor (CvPcb), PCB layout tool (Pcbnew), and Ngspice simulation workflow.</p>

  <div class="section-h3">Software Required</div>
  <p>A Personal Computer installed with <strong>eSim (v2.0 or higher)</strong>, integrated with KiCad (Eeschema, CvPcb, Pcbnew), Ngspice, and Python plotting libraries.</p>

  <div class="section-h3">Theory & Overview of eSim Suite</div>
  <p><strong>eSim</strong> (formerly known as Oscad / FreeEDA) is an integrated open-source Electronic Design Automation (EDA) tool for circuit design, simulation, analysis, and PCB design. It was developed by the FOSSEE team at IIT Bombay using open-source software packages including <strong>KiCad, Ngspice, Python, and Scilab</strong>.</p>
  
  <ul>
    <li><strong>Schematic Creation (Eeschema):</strong> Used to build electronic circuit schematics with standard active/passive components and eSim simulation-compatible models.</li>
    <li><strong>Component Libraries:</strong> Contains standard Eeschema libraries and specialized <em>eSim_Sources, eSim_Devices, eSim_Subckt</em> libraries compatible with Ngspice engine.</li>
    <li><strong>Netlist Generation & Conversion:</strong> Converts graphical circuit schematics into textual netlists and subsequently translates them into Ngspice-compatible SPICE netlists.</li>
    <li><strong>Footprint Association (CvPcb):</strong> Associates electronic components in the schematic with real physical footprints (Through-Hole THT or Surface Mount SMD).</li>
    <li><strong>PCB Layout Editor (Pcbnew):</strong> Allows track placement, multi-layer routing, design rule configuration, copper zone pouring, DRC checks, and Gerber file generation.</li>
  </ul>

  <div class="figure-box">
    <img src="IMG_10_JPEG" alt="eSim Main Interface and Workspace Window">
    <div class="caption">Figure 1.1: eSim Interface and Project Navigation Environment</div>
  </div>

  <div class="section-h3">Component Libraries in eSim</div>
  <table class="data-table">
    <thead>
      <tr>
        <th>Library Name</th>
        <th>Description & Key Components</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>eSim_Sources</strong></td>
        <td>AC, DC, Sine, Pulse, and piecewise linear sources for circuit excitation.</td>
      </tr>
      <tr>
        <td><strong>eSim_Devices</strong></td>
        <td>Diodes, Transistors (BJT, JFET, MOSFET), Zener, and passive elements.</td>
      </tr>
      <tr>
        <td><strong>eSim_Subckt</strong></td>
        <td>Integrated operational amplifiers (LM741), 555 Timer ICs, and digital modules.</td>
      </tr>
      <tr>
        <td><strong>eSim_Plot</strong></td>
        <td>Plot probes (plot_v1, plot_i) used to measure node voltages and branch currents.</td>
      </tr>
    </tbody>
  </table>

  <div class="section-h3">Result</div>
  <p>Familiarization with the eSim and KiCad EDA tool suite, workspace setup, component libraries, and circuit design workflow was successfully completed.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / Laboratory Sign-off</span>
      <span>Exp No. 1</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">🖥️</div>
      <strong>[ ATTACH / PASTE eSim WORKSPACE AND INTERFACE SCREENSHOT HERE ]</strong>
      <span>Workspace Directory: eSim-Workspace | Projects Verified: RC Circuit, 7805 Regulator, CE Amplifier</span>
    </div>
    <div class="obs-footer">
      <span>Date Performed: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Grade: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 2 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 2: Schematic Creation and Simulation of RC Circuit</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To design an RC low-pass circuit schematic in Eeschema, perform Electrical Rules Check (ERC), generate the SPICE netlist, and plot the transient input and output waveforms using Ngspice in eSim.</p>

  <div class="section-h3">Apparatus & Tools Required</div>
  <p>Personal Computer with eSim EDA software installed, containing Eeschema, KiCad-to-Ngspice converter, and Ngspice simulation engine.</p>

  <div class="section-h3">Circuit Specifications</div>
  <ul>
    <li>Input Voltage (Vs): Sine Wave, 10V Peak-to-Peak (5V amplitude), Frequency = 50 Hz.</li>
    <li>Resistor (R): 1 k-Ohm.</li>
    <li>Capacitor (C): 1 micro-Farad.</li>
  </ul>

  <div class="section-h3">Procedure</div>
  <ol>
    <li>Open eSim and create a new project named <strong>RC_Circuit</strong>.</li>
    <li>Click on <strong>Open Schematic</strong> to launch Eeschema.</li>
    <li>Click on <em>Place Component</em> (or press 'A'), search for <code>eSim_Devices</code>, select <strong>Resistor</strong> and <strong>Capacitor</strong>, and place them on the schematic sheet.</li>
    <li>From <code>eSim_Sources</code>, select and place a <strong>SINE</strong> source. Place <strong>GND</strong> and <strong>PWR_FLAG</strong> symbols.</li>
    <li>Place voltage plot probes (<code>plot_v1</code>) at the input source node and output capacitor node.</li>
    <li>Wire all components using <em>Place Wire</em> (hotkey 'W').</li>
    <li>Click on <strong>Annotate Schematic Components</strong> to assign references (R1, C1, V1).</li>
    <li>Run <strong>Electrical Rules Check (ERC)</strong> to ensure there are no unconnected pins or floating nodes.</li>
    <li>Click on <strong>Generate Netlist</strong>, select default SPICE format, and save the netlist.</li>
    <li>In eSim main window, run <strong>KiCad-to-Ngspice</strong> converter. Select <em>Transient Analysis</em> with Start Time = 0, Stop Time = 100ms, Step Time = 0.1ms.</li>
    <li>Run simulation and observe the transient input and output voltage waveforms.</li>
  </ol>

  <div class="figure-box">
    <img src="IMG_14_PNG" alt="RC Circuit Schematic and Wiring in Eeschema">
    <div class="caption">Figure 2.1: Annotated Schematic of RC Circuit with Voltage Plot Probes in Eeschema</div>
  </div>

  <div class="section-h3">Result</div>
  <p>The RC circuit schematic was successfully drafted, annotated, checked with ERC, and simulated. The capacitor charging-discharging behavior and low-pass filtering response were verified.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation & Output Waveforms</span>
      <span>Exp No. 2</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">📈</div>
      <strong>[ ATTACH / PASTE SIMULATION RESULT WAVEFORM HERE ]</strong>
      <span>Plot of Vin(t) and Vout(t) showing phase shift and attenuation at 50 Hz</span>
    </div>
    <table class="data-table" style="margin-top: 6px;">
      <thead>
        <tr>
          <th>Parameter</th>
          <th>Theoretical Value</th>
          <th>Observed / Simulated Value</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Input Voltage (Vp-p)</td>
          <td>10.0 V</td>
          <td></td>
        </tr>
        <tr>
          <td>Output Voltage (Vp-p)</td>
          <td>~ 3.03 V (f = 50 Hz)</td>
          <td></td>
        </tr>
        <tr>
          <td>Cut-off Frequency (fc = 1 / 2*pi*R*C)</td>
          <td>159.15 Hz</td>
          <td></td>
        </tr>
      </tbody>
    </table>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 3 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 3: Mapping Components of an Electronic Circuit (7805 Voltage Regulator)</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To design the schematic for a 7805 DC regulated power supply and map each schematic component to its physical footprint using the CvPcb footprint assignment tool in eSim.</p>

  <div class="section-h3">Components & Tools Required</div>
  <p>Personal Computer with eSim/KiCad. Components: LM7805 IC, 1N4007 Diodes (x4 for bridge), Electrolytic Capacitors (1000 uF, 3.3 uF), Resistor (1 k-Ohm), Screw Terminals (2-pin), Pin Headers.</p>

  <div class="section-h3">Theory</div>
  <p>The <strong>LM7805</strong> is a three-pin positive linear voltage regulator integrated circuit that delivers a fixed +5V regulated output. It provides internal current limiting, thermal shutdown, and safe operating area protection. Pin 1 is Unregulated Input (7V - 35V), Pin 2 is Ground (0V), and Pin 3 is Regulated Output (+5V).</p>
  
  <p>While simulation schematics utilize virtual sources and voltage probes, a <strong>PCB schematic</strong> requires physical connection terminals (Screw Terminals or Pin Headers) in place of simulated sources, and each component must have an associated physical package footprint (THT/SMD) defined in CvPcb.</p>

  <div class="figure-box">
    <img src="IMG_16_PNG" alt="7805 Voltage Regulator Circuit Schematic">
    <div class="caption">Figure 3.1: Schematic of 7805 Regulated Power Supply with Connectors in Eeschema</div>
  </div>

  <div class="section-h3">Footprint Assignment Table (CvPcb Mapping)</div>
  <table class="data-table">
    <thead>
      <tr>
        <th>Component</th>
        <th>Designator</th>
        <th>Footprint Library</th>
        <th>Selected Physical Footprint</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Input Connector</td>
        <td>J1</td>
        <td>Connectors_Terminal_Blocks</td>
        <td>TerminalBlock_PXC_2_Pin_Pitch5.08mm</td>
      </tr>
      <tr>
        <td>Bridge Diodes (x4)</td>
        <td>D1 - D4</td>
        <td>Diodes_THT</td>
        <td>D_DO-41_SOD81_Horizontal_RM10</td>
      </tr>
      <tr>
        <td>Filter Capacitor</td>
        <td>C1 (1000 uF)</td>
        <td>Capacitors_THT</td>
        <td>CP_Radial_D10.0mm_P5.00mm</td>
      </tr>
      <tr>
        <td>Regulator IC</td>
        <td>U1 (LM7805)</td>
        <td>TO_SOT_Packages_THT</td>
        <td>TO-220_Vertical</td>
      </tr>
      <tr>
        <td>Output Capacitor</td>
        <td>C2 (3.3 uF)</td>
        <td>Capacitors_THT</td>
        <td>CP_Radial_D6.3mm_P2.50mm</td>
      </tr>
      <tr>
        <td>Output Connector</td>
        <td>J2</td>
        <td>Pin_Headers</td>
        <td>Pin_Header_Straight_1x02_Pitch2.54mm</td>
      </tr>
    </tbody>
  </table>

  <div class="figure-box">
    <img src="IMG_29_PNG" alt="CvPcb Footprint Association Window">
    <div class="caption">Figure 3.2: Completed Component Footprint Association in CvPcb</div>
  </div>

  <div class="section-h3">Result</div>
  <p>Component mapping for the 7805 voltage regulator was successfully completed. Physical footprints were associated for all components in CvPcb and saved to the PCB netlist.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / Footprint Verification</span>
      <span>Exp No. 3</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">🔍</div>
      <strong>[ ATTACH / PASTE CvPcb COMPONENT MAPPING SCREENSHOT HERE ]</strong>
      <span>Verification of 0 unassigned components and netlist synchronization</span>
    </div>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Grade: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 4 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 4: Setting Parameters for PCB Design</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To import the assigned netlist into Pcbnew, organize and place component footprints, configure Global Design Rules (track widths, clearances, via sizes), and draw the board edge outline.</p>

  <div class="section-h3">Tools Used</div>
  <p>eSim PCB Layout Editor (Pcbnew), Netlist reader, Design Rules Editor.</p>

  <div class="section-h3">Procedure</div>
  <ol>
    <li>Launch <strong>Pcbnew</strong> from eSim.</li>
    <li>Click on <strong>Read Netlist</strong> from the top toolbar, browse to the generated <code>.net</code> file, and click <em>Read Current Netlist</em>.</li>
    <li>Close the dialog. The footprints will appear clustered at the origin with ratsnest lines showing electrical connections.</li>
    <li>Separate and place footprints logically: orient input connectors on the left, regulator in the middle, and output header on the right. Use hotkey 'M' to move and 'R' to rotate.</li>
    <li>Open <strong>Design Rules Editor</strong>:
      <ul>
        <li>Set <em>Min Track Width</em> = 0.8 mm (or 31.5 mils) for signal lines.</li>
        <li>Set <em>Power Track Width</em> = 1.2 mm - 1.5 mm for high current lines.</li>
        <li>Set <em>Clearance</em> = 0.3 mm (or 12 mils).</li>
        <li>Set <em>Min Via Diameter</em> = 0.8 mm, <em>Min Via Drill</em> = 0.4 mm.</li>
      </ul>
    </li>
    <li>Select layer <strong>Edge.Cuts</strong>. Select the <em>Graphic Line</em> tool and draw a closed rectangular boundary defining the physical PCB size.</li>
  </ol>

  <div class="figure-box">
    <img src="IMG_34_PNG" alt="Component Footprints Arranged in Pcbnew">
    <div class="caption">Figure 4.1: Component Placement and Ratsnest Lines in Pcbnew</div>
  </div>

  <div class="figure-box">
    <img src="IMG_39_PNG" alt="Design Rules and Board Outline in Pcbnew">
    <div class="caption">Figure 4.2: Board Outline on Edge.Cuts Layer and Global Design Rules Configuration</div>
  </div>

  <div class="section-h3">Result</div>
  <p>The PCB netlist was successfully read into Pcbnew. Footprints were oriented and arranged, board boundary was drawn on Edge.Cuts, and design rules were properly configured.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / Board Parameters</span>
      <span>Exp No. 4</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">📐</div>
      <strong>[ ATTACH / PASTE BOARD OUTLINE AND PLACEMENT SCREENSHOT HERE ]</strong>
      <span>Board Dimensions: Width = 83.82 mm, Height = 39.37 mm | Track Width: 1.2 mm</span>
    </div>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 5 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 5: Laying Tracks on PCB & Exporting to Gerber Format</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To route copper tracks on the Bottom Copper (B.Cu) layer for the 7805 regulator circuit, create filled ground copper planes, perform Design Rules Check (DRC), and generate manufacturing Gerber and drill files.</p>

  <div class="section-h3">Software Required</div>
  <p>eSim / KiCad Pcbnew, GerbView (Gerber File Viewer).</p>

  <div class="section-h3">Procedure</div>
  <ol>
    <li>In Pcbnew, select the working copper layer as <strong>B.Cu (Bottom Copper)</strong>.</li>
    <li>Select <em>Route Tracks</em> (hotkey 'X'). Click on a component pad and route along ratsnest lines avoiding 90-degree acute angles (use 45-degree chamfered bends).</li>
    <li>Route all connections between terminals, diodes, capacitors, and regulator pins.</li>
    <li>Create a ground pour: select <em>Add Filled Zones</em>, choose B.Cu layer, associate with <code>GND</code> net, and draw a polygon enclosing the board. Right-click and select <em>Fill Zone</em>.</li>
    <li>Add text labels (e.g., student name, roll number, project name) on the <strong>F.Silks (Front Silkscreen)</strong> layer.</li>
    <li>Run <strong>Design Rules Check (DRC)</strong>: click <em>Perform DRC</em>. Verify 0 Unconnected nets and 0 Clearance errors.</li>
    <li>Click <strong>File -> Plot</strong>. Select output format as <strong>Gerber</strong>. Check essential layers: <code>F.Cu, B.Cu, F.Silks, B.Silks, F.Mask, B.Mask, Edge.Cuts</code>. Click <em>Plot</em>.</li>
    <li>Click <strong>Generate Drill Files</strong> to create the NC drill file (<code>.drl</code>).</li>
    <li>Launch <strong>GerbView</strong>, load the plotted Gerber layers, and inspect the manufacturing output.</li>
  </ol>

  <div class="figure-box">
    <img src="IMG_43_PNG" alt="PCB Layout Routed with Ground Zone">
    <div class="caption">Figure 5.1: Completed 7805 Regulator PCB Layout with Filled Ground Zone on B.Cu</div>
  </div>

  <div class="figure-box">
    <img src="IMG_48_PNG" alt="Gerber Files Viewed in GerbView">
    <div class="caption">Figure 5.2: Inspection of Generated Gerber Layers in GerbView</div>
  </div>

  <div class="section-h3">Result</div>
  <p>Routing on the B.Cu layer was completed without DRC violations. Filled ground copper zones, silkscreen text, and complete Gerber and drill files were successfully produced.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / Routed PCB & DRC Check</span>
      <span>Exp No. 5</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">⚡</div>
      <strong>[ ATTACH / PASTE COMPLETED PCB LAYOUT & DRC REPORT SCREENSHOT HERE ]</strong>
      <span>DRC Status: 0 Errors, 0 Unconnected Nets | Layers Plotted: B.Cu, B.Mask, Edge.Cuts</span>
    </div>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 6 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 6: PCB Design of a Common Emitter Amplifier (CEA)</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To design the complete schematic, map footprints, and create the single-sided PCB layout for a Common Emitter BJT Voltage Amplifier using eSim.</p>

  <div class="section-h3">Circuit Components & Apparatus</div>
  <ul>
    <li>BJT NPN Transistor: BC107 (TO-18 / TO-92 package).</li>
    <li>Resistors: R1 = 1 k-Ohm, R2 = 6.8 k-Ohm, R3 = 2.7 k-Ohm, R4 = 1.5 k-Ohm, R5 = 1 k-Ohm, R6 = 10 k-Ohm.</li>
    <li>Capacitors: C1 = 10 uF (input coupling), C2 = 100 uF (emitter bypass), C3 = 10 uF (output coupling).</li>
    <li>Connectors: 2-Pin Screw Terminal (Input J1), 1-Pin Terminal (VCC J2), 2-Pin Connector (Output J3).</li>
  </ul>

  <div class="section-h3">Theory</div>
  <p>The <strong>Common Emitter Amplifier</strong> provides high voltage and current gain, resulting in high power gain. The input signal is applied between the base and emitter, while the amplified output is taken from collector to emitter. A 180-degree phase shift occurs between input and output waveforms. Voltage divider bias (R2, R3) ensures bias stability. Bypass capacitor C2 prevents negative AC feedback, ensuring high AC voltage gain.</p>

  <div class="figure-box">
    <img src="IMG_49_PNG" alt="Common Emitter Amplifier Schematic">
    <div class="caption">Figure 6.1: Schematic Diagram of Common Emitter BJT Amplifier in Eeschema</div>
  </div>

  <div class="figure-box">
    <img src="IMG_51_PNG" alt="Common Emitter Amplifier PCB Layout">
    <div class="caption">Figure 6.2: Routed Single-Sided PCB Layout of Common Emitter Amplifier in Pcbnew</div>
  </div>

  <div class="section-h3">Result</div>
  <p>The Common Emitter Amplifier schematic and single-layer PCB layout were designed, routed with design rule compliance, and verified using DRC.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / CEA Layout & Waveform Result</span>
      <span>Exp No. 6</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">📊</div>
      <strong>[ ATTACH / PASTE CEA PCB LAYOUT & FREQUENCY RESPONSE / OUTPUT WAVEFORM HERE ]</strong>
      <span>Vin = 20 mVp-p at 1 kHz | Expected Vout Phase Shift: 180 degrees</span>
    </div>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 7 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 7: PCB Layout Design of an Astable Multivibrator</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To create the schematic, associate footprints, and design the PCB layout for a two-transistor Astable Multivibrator (free-running square wave oscillator) using eSim.</p>

  <div class="section-h3">Components & Specifications</div>
  <ul>
    <li>Transistors: 2x NPN (BC547 / eSim_NPN).</li>
    <li>Timing Capacitors: C1 = C2 = 22 uF.</li>
    <li>Collector Resistors: R1 = R4 = 1 k-Ohm; Base Resistors: R2 = R3 = 10 k-Ohm (or LEDs D1, D2).</li>
    <li>Output Indicators: 2x Red LEDs.</li>
    <li>Power Supply: +9V DC battery via 2-pin connector.</li>
  </ul>

  <div class="section-h3">Theory</div>
  <p>An <strong>Astable Multivibrator</strong> is a cross-coupled two-stage regenerative switching circuit that has no stable state. Transistors Q1 and Q2 alternate continuously between cutoff and saturation due to the charging and discharging of capacitors C1 and C2. The oscillation frequency is given by: <em>f = 1 / [0.693 * (R2*C1 + R3*C2)] ~ 0.72 / (R * C)</em>.</p>

  <div class="figure-box">
    <img src="IMG_53_JPEG" alt="Astable Multivibrator Schematic in Eeschema">
    <div class="caption">Figure 7.1: Schematic of BJT Astable Multivibrator with Flashing LEDs</div>
  </div>

  <div class="figure-box">
    <img src="IMG_55_JPEG" alt="Astable Multivibrator PCB Layout in Pcbnew">
    <div class="caption">Figure 7.2: Single-Sided PCB Layout of Astable Multivibrator in Pcbnew</div>
  </div>

  <div class="section-h3">Result</div>
  <p>The Astable Multivibrator schematic and PCB layout were successfully designed, routed with ground planes, and exported for fabrication.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / Astable Multivibrator Output</span>
      <span>Exp No. 7</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">〰️</div>
      <strong>[ ATTACH / PASTE ASTABLE MULTIVIBRATOR LAYOUT & SQUARE WAVEFORM HERE ]</strong>
      <span>Square Wave Output observed at Collector of Q1 and Q2 | Alternate LED blinking verified</span>
    </div>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 8 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 8: Complete PCB Layout Design for 7805 Voltage Regulator</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To design the complete production-grade PCB layout with exact mechanical dimensions, full-wave diode bridge, filter capacitors, LM7805 regulator IC, and power silkscreen markings.</p>

  <div class="section-h3">Circuit Description</div>
  <p>This circuit represents a complete self-contained DC power supply module. AC power (12V) is applied at input screw terminal J1, rectified by full-wave bridge diodes (D1-D4), filtered by electrolytic capacitor C1 (1000 uF), regulated to +5V by LM7805 (X1), and stabilized by C2 (3.3 uF) with reverse protection diode D5 and load resistor R1.</p>

  <div class="figure-box">
    <img src="IMG_59_PNG" alt="Complete 7805 Voltage Regulator Schematic">
    <div class="caption">Figure 8.1: Complete Schematic of 7805 Regulated Power Supply</div>
  </div>

  <div class="figure-box">
    <img src="IMG_57_PNG" alt="Complete 7805 PCB Layout with Dimensions">
    <div class="caption">Figure 8.2: Finished Production PCB Layout of 7805 Regulator with Exact Board Dimensions (83.82 mm x 39.37 mm)</div>
  </div>

  <div class="section-h3">Result</div>
  <p>Production PCB layout for the 7805 Voltage Regulator was designed with precise board dimensions (83.820 mm x 39.370 mm), verified by DRC, and prepared for fabrication.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / Regulated DC Output</span>
      <span>Exp No. 8</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">🔋</div>
      <strong>[ ATTACH / PASTE 7805 REGULATOR OUTPUT WAVEFORM & LAYOUT HERE ]</strong>
      <span>Unregulated DC Input (Vin): 12.0 V | Regulated Output (Vout): +5.02 V DC</span>
    </div>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 9 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 9: PCB Layout Design for Galvanic Isolation Circuit</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To design the schematic and PCB layout for a Galvanic Isolation Circuit utilizing an isolation transformer, rectifier diode, and filtering capacitor to electrically isolate input and output domains.</p>

  <div class="section-h3">Theory</div>
  <p><strong>Galvanic Isolation</strong> is a design principle that isolates functional sections of electrical systems to prevent direct DC current flow while allowing energy or signal transmission via magnetic flux (transformers) or light (optocouplers). It prevents ground loops, protects sensitive measurement electronics against hazardous voltage surges, and eliminates high common-mode noise.</p>

  <div class="figure-box">
    <img src="IMG_61_PNG" alt="Galvanic Isolation Circuit Schematic">
    <div class="caption">Figure 9.1: Schematic of Galvanic Isolation Circuit with Isolation Transformer</div>
  </div>

  <div class="figure-box">
    <img src="IMG_63_PNG" alt="Galvanic Isolation Circuit PCB Layout">
    <div class="caption">Figure 9.2: Routed PCB Layout of Galvanic Isolation Circuit Showing Physical Separation of Primary and Secondary Grounds</div>
  </div>

  <div class="section-h3">Result</div>
  <p>The Galvanic Isolation PCB layout was successfully designed with strict physical creepage and clearance separation between primary and secondary domains.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / Isolation Layout</span>
      <span>Exp No. 9</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">🛡️</div>
      <strong>[ ATTACH / PASTE GALVANIC ISOLATION PCB LAYOUT SCREENSHOT HERE ]</strong>
      <span>Creepage & Clearance Verification: High-voltage barrier maintained | Zero DC ground continuity</span>
    </div>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 10 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 10: Printing the Layout on the PCB</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To transfer the artwork pattern of the PCB layout onto the copper-clad laminate using photolithography / photoresist transfer and CopperCam CNC isolation milling.</p>

  <div class="section-h3">Tools & Software Required</div>
  <p>CopperCam software, Mach-3 CNC controller software, UV exposure unit, Copper clad single-sided laminate board, Photoresist film / Glossy paper transfer film.</p>

  <div class="section-h3">Theory & Methods</div>
  <p>Pattern transfer converts the digital CAD artwork into an etch-resistant physical mask on the copper laminate:</p>
  <ul>
    <li><strong>Photolithographic Transfer:</strong> The copper surface is coated with a photosensitive polymer (photoresist), overlaid with the high-contrast photo-tool film, and exposed to Ultraviolet (UV) light. Unexposed resist is removed using a developer solution (1% Na2CO3).</li>
    <li><strong>CNC Isolation Routing (CopperCam):</strong> Gerber files are loaded into CopperCam, which calculates milling toolpaths to engrave isolation contours around copper tracks.</li>
  </ul>

  <div class="figure-box">
    <img src="IMG_65_JPG" alt="CopperCam Software CNC Milling Interface">
    <div class="caption">Figure 10.1: CopperCam Software Toolpath Calculation and Track Engraving Preview</div>
  </div>

  <div class="section-h3">Procedure</div>
  <ol>
    <li>Open CopperCam software. Load the top or bottom copper Gerber file (<code>.gbr</code>).</li>
    <li>Verify contour isolation paths. Open the drill file and align pad drill coordinates.</li>
    <li>Calculate contour isolation using <em>Machine -> Calculate Contours</em>.</li>
    <li>Generate CNC G-code files for engraving, pad drilling, and board cutout.</li>
    <li>Launch Mach-3 CNC control software, zero the tool coordinates (X=0, Y=0, Z=0), and run isolation engraving on the copper clad laminate.</li>
  </ol>

  <div class="section-h3">Result</div>
  <p>The PCB layout artwork was successfully transferred to the copper-clad laminate board with accurate track contours and pad registrations.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / Printed PCB Board</span>
      <span>Exp No. 10</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">🖨️</div>
      <strong>[ ATTACH / PASTE PHOTO OF PRINTED PATTERN ON COPPER LAMINATE HERE ]</strong>
      <span>Track Resolution Verified: 0.8 mm / 1.2 mm tracks cleanly defined without bridges</span>
    </div>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 11 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 11: Etching and Drilling on Printed Circuit Board</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To chemically etch unwanted exposed copper from the laminate board using Ferric Chloride (FeCl3) solution, strip the photoresist, and drill component pin holes.</p>

  <div class="section-h3">Materials Required</div>
  <p>Pattern-transferred copper board, Ferric Chloride (FeCl3) etchant solution, Plastic etching bath, Acetone / Isopropanol (stripper), PCB drilling machine (0.8 mm, 1.0 mm, 1.2 mm bits), Safety gloves and goggles.</p>

  <div class="section-h3">Theory & Chemical Reaction</div>
  <p>Chemical etching selectively dissolves unprotected copper into copper chloride. The reaction with Ferric Chloride is:</p>
  <p style="text-align: center; font-weight: bold;">FeCl3 + Cu -> FeCl2 + CuCl</p>
  <p style="text-align: center; font-weight: bold;">FeCl3 + CuCl -> FeCl2 + CuCl2</p>
  <p>After etching, the board is thoroughly washed with water, and the protective resist layer is stripped using acetone, exposing pristine copper conductive tracks.</p>

  <div class="figure-box">
    <img src="IMG_66_JPG" alt="Etched and Drilled PCB Board">
    <div class="caption">Figure 11.1: Chemically Etched and Drilled Copper PCB Board</div>
  </div>

  <div class="section-h3">Drilling Procedure</div>
  <ol>
    <li>Center-punch pad locations using drill guidance holes.</li>
    <li>Select 0.8 mm drill bit for standard resistor and diode leads; 1.0 mm for IC pins and transistors; 1.2 mm - 1.5 mm for screw terminal blocks.</li>
    <li>Drill perpendicular holes using high-speed PCB drill press. Clean and deburr all holes.</li>
  </ol>

  <div class="section-h3">Result</div>
  <p>Chemical etching and precision component drilling were successfully performed. Unwanted copper was completely dissolved, leaving crisp conductive tracks.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / Etched Board Inspection</span>
      <span>Exp No. 11</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">🧪</div>
      <strong>[ ATTACH / PASTE PHOTO OF ETCHED AND DRILLED PCB BOARD HERE ]</strong>
      <span>Inspection: No track breaks, no short circuits, pad drill holes cleanly aligned</span>
    </div>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 12 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 12: Soldering Process and Component Assembly on PCB</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To mount and solder electronic components onto the fabricated PCB using appropriate soldering technique, rosin-core solder wire, and temperature-controlled soldering station.</p>

  <div class="section-h3">Apparatus & Materials</div>
  <p>Soldering Iron (25W - 35W, 300C - 350C), 60/40 Tin-Lead or Lead-Free Solder Wire (0.8 mm), Rosin Flux, Cellulose cleaning sponge, Wire cutters, Desoldering pump, Fabricated PCB board, Components.</p>

  <div class="figure-box">
    <img src="IMG_67_JPG" alt="PCB Hand Soldering Technique">
    <div class="caption">Figure 12.1: Proper Soldering Iron and Solder Wire Angle on PCB Pad</div>
  </div>

  <div class="section-h3">Step-by-Step Soldering Technique</div>
  <ol>
    <li><strong>Surface Preparation:</strong> Clean copper pads with isopropyl alcohol to remove oxide films.</li>
    <li><strong>Component Insertion:</strong> Insert low-profile components first (resistors, diodes), bend leads slightly to secure in place. Then insert sockets, transistors, capacitors, and terminal blocks.</li>
    <li><strong>Joint Heating:</strong> Place the tinned iron tip so it touches both the copper pad and component lead simultaneously for 1.5 to 2 seconds.</li>
    <li><strong>Solder Application:</strong> Feed solder wire into the joint (not directly onto the iron tip). Allow solder to flow smoothly around the lead forming a shiny concave fillet.</li>
    <li><strong>Cooling & Inspection:</strong> Remove solder wire, then remove iron tip. Allow joint to solidify undisturbed for 3 seconds.</li>
    <li><strong>Lead Trimming:</strong> Trim excess leads just above the solder joint using flush diagonal cutters.</li>
  </ol>

  <div class="section-h3">Result</div>
  <p>Components were successfully mounted and soldered onto the PCB. All solder joints exhibited clean concave wetting fillets with zero bridging or cold joints.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation / Solder Joint Quality</span>
      <span>Exp No. 12</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">🔧</div>
      <strong>[ ATTACH / PASTE PHOTO OF ASSEMBLED AND SOLDERED PCB BOARD HERE ]</strong>
      <span>Visual Inspection: Good wetting, shiny concave solder fillets, no bridges</span>
    </div>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 13 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 13: Testing of an Electronic Circuit on PCB - 1 (Astable Multivibrator)</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To power, test, and experimentally verify the operation of the assembled Astable Multivibrator PCB, observing LED blinking rates and capturing output square waveforms on CRO / DSO.</p>

  <div class="section-h3">Apparatus Required</div>
  <p>Fabricated Astable Multivibrator PCB, 9V DC Power Supply / Battery, Cathode Ray Oscilloscope (CRO) / Digital Storage Oscilloscope (DSO), Digital Multimeter (DMM), Connecting probes.</p>

  <div class="figure-box">
    <img src="IMG_68_JPEG" alt="Fabricated and Assembled Astable Multivibrator PCB">
    <div class="caption">Figure 13.1: Fully Assembled and Tested Astable Multivibrator PCB Hardware</div>
  </div>

  <div class="section-h3">Testing Procedure</div>
  <ol>
    <li>Perform power-off continuity check using DMM to ensure no short circuit between VCC and GND.</li>
    <li>Connect the +9V power source to terminal pin J5.</li>
    <li>Observe visual operation: LEDs D1 and D2 must flash alternately at a steady switching rate.</li>
    <li>Connect CRO Channel 1 probe to collector of transistor Q1 and ground clip to PCB ground.</li>
    <li>Measure output voltage swing (VOH, VOL), ON time (TON), OFF time (TOFF), and calculate frequency f = 1 / (TON + TOFF).</li>
  </ol>

  <div class="section-h3">Result</div>
  <p>The Astable Multivibrator PCB was successfully tested. Alternate LED switching was visually verified, and output square waveforms were observed on the oscilloscope.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation & CRO Measurements</span>
      <span>Exp No. 13</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">📺</div>
      <strong>[ ATTACH / PASTE CRO OSCILLOSCOPE WAVEFORM SCREENSHOT HERE ]</strong>
      <span>Square wave observed at Collector node | Vp-p = 8.8 V, Switching Frequency f ~ 2.5 Hz</span>
    </div>
    <table class="data-table" style="margin-top: 6px;">
      <thead>
        <tr>
          <th>Measurement Parameter</th>
          <th>Theoretical Value</th>
          <th>Measured / Practical Value</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Output High Voltage (VOH)</td>
          <td>9.0 V</td>
          <td></td>
        </tr>
        <tr>
          <td>Output Low Voltage (VOL)</td>
          <td>~ 0.2 V (VCE(sat))</td>
          <td></td>
        </tr>
        <tr>
          <td>Time Period (T = TON + TOFF)</td>
          <td>0.40 s</td>
          <td></td>
        </tr>
        <tr>
          <td>Oscillation Frequency (f)</td>
          <td>2.5 Hz</td>
          <td></td>
        </tr>
      </tbody>
    </table>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

<!-- EXPERIMENT 14 -->
<div class="page-break"></div>
<div class="exp-container">
  <div class="exp-header">
    <h2>Experiment 14: Testing of an Electronic Circuit on PCB - 2 (Schmitt Trigger)</h2>
    <div class="exp-meta">
      <span>Course Code: 20EC11S2 - PCB Designing</span>
      <span>Gayatri Vidya Parishad College of Engineering (A)</span>
    </div>
  </div>

  <div class="section-h3">Aim</div>
  <p>To test and evaluate the hardware performance of the designed Schmitt Trigger circuit on PCB, determining Upper Threshold Voltage (VUT), Lower Threshold Voltage (VLT), and hysteresis characteristics.</p>

  <div class="section-h3">Apparatus Required</div>
  <p>Fabricated Schmitt Trigger PCB, Dual Trace Oscilloscope / DSO, Function Generator (Sine wave input), Regulated DC Power Supply (+/- 12V), Digital Multimeter.</p>

  <div class="figure-box">
    <img src="IMG_70_JPG" alt="Fabricated Schmitt Trigger PCB Board">
    <div class="caption">Figure 14.1: Assembled and Tested Schmitt Trigger PCB Hardware</div>
  </div>

  <div class="section-h3">Testing Procedure</div>
  <ol>
    <li>Apply dual power supply voltages (+/- 12V) to the respective supply terminals on the PCB.</li>
    <li>Connect Function Generator to input terminal: Sine wave, 10Vp-p, 1 kHz.</li>
    <li>Connect CRO Channel 1 to input signal, Channel 2 to Schmitt Trigger output.</li>
    <li>Set CRO to Dual mode. Observe the clean square wave transition at the output.</li>
    <li>Identify switching transition points to determine Upper Threshold Voltage (VUT) and Lower Threshold Voltage (VLT). Calculate hysteresis VH = VUT - VLT.</li>
  </ol>

  <div class="section-h3">Result</div>
  <p>The Schmitt Trigger PCB circuit was successfully tested. Waveform squaring and hysteresis voltage characteristics (VUT, VLT) were verified on the oscilloscope.</p>

  <div class="observation-box">
    <div class="obs-title">
      <span>Observation & CRO Hysteresis Measurements</span>
      <span>Exp No. 14</span>
    </div>
    <div class="screenshot-frame">
      <div class="icon">📈</div>
      <strong>[ ATTACH / PASTE SCHMITT TRIGGER INPUT-OUTPUT CRO WAVEFORM HERE ]</strong>
      <span>Sine-to-Square wave conversion observed | Upper Threshold VUT and Lower Threshold VLT</span>
    </div>
    <table class="data-table" style="margin-top: 6px;">
      <thead>
        <tr>
          <th>Parameter</th>
          <th>Theoretical Value</th>
          <th>Practical / Measured Value</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Upper Threshold Voltage (VUT)</td>
          <td>+2.50 V</td>
          <td></td>
        </tr>
        <tr>
          <td>Lower Threshold Voltage (VLT)</td>
          <td>-2.50 V</td>
          <td></td>
        </tr>
        <tr>
          <td>Hysteresis Voltage (VH = VUT - VLT)</td>
          <td>5.00 V</td>
          <td></td>
        </tr>
        <tr>
          <td>Output High (VOH)</td>
          <td>+10.5 V</td>
          <td></td>
        </tr>
        <tr>
          <td>Output Low (VOL)</td>
          <td>-10.5 V</td>
          <td></td>
        </tr>
      </tbody>
    </table>
    <div class="obs-footer">
      <span>Date: ____________</span>
      <span>Student Signature: ____________</span>
      <span>Faculty Signature & Marks: ____________________</span>
    </div>
  </div>
</div>

</body>
</html>
"""

for placeholder, b64_data in images_map.items():
    html_template = html_template.replace(placeholder, b64_data)

html_out_path = os.path.join(WORKSPACE, 'PCB_Design_Lab_Manual_Observation.html')
with open(html_out_path, 'w', encoding='utf-8') as f:
    f.write(html_template)

print('HTML successfully created! Size:', os.path.getsize(html_out_path))

# Now convert to PDF using Edge Headless
edge_path = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
if not os.path.exists(edge_path):
    edge_path = r'C:\Program Files\Google\Chrome\Application\chrome.exe'

pdf_out_path = os.path.join(WORKSPACE, 'PCB_Design_Lab_Manual_Observation.pdf')
downloads_pdf = r'C:\Users\Bharadwaj\Downloads\PCB_Design_Lab_Manual_Observation.pdf'

cmd = [
    edge_path,
    '--headless',
    '--disable-gpu',
    '--no-pdf-header-footer',
    '--run-all-compositor-stages-before-draw',
    f'--print-to-pdf={pdf_out_path}',
    html_out_path
]

print('Running Edge PDF generation...')
res = subprocess.run(cmd, capture_output=True, text=True)
print('PDF generation exit code:', res.returncode)

if os.path.exists(pdf_out_path):
    size = os.path.getsize(pdf_out_path)
    print(f'PDF successfully generated at: {pdf_out_path} ({size} bytes)')
    # Also copy to Downloads folder for instant accessibility
    import shutil
    shutil.copy2(pdf_out_path, downloads_pdf)
    print(f'Also copied to: {downloads_pdf}')
else:
    print('Error: PDF not created!')
