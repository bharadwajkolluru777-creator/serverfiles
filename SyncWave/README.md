# 🎧 SyncWave // Precision Audio Multi-Device Synchronizer

SyncWave is an advanced, high-fidelity music player that synchronizes audio playback across multiple devices and browsers in perfect phase alignment. Built with custom Web Audio API architectures, it features an NTP-style (Network Time Protocol) clock alignment engine, smooth playback rate steering (avoiding annoying audio hops), and a virtual 3D acoustic room panner that turns a collection of standard mobile devices into a distributed multi-channel surround sound system.

---

## 🚀 Key Features

*   **⚡ Phase-Locked Synchronization**: Sub-15ms audio alignment using an NTP-style time synchronization protocol.
*   **📈 Smooth Micro-Steering**: Adjusts local audio `playbackRate` dynamically (by ±2.5%) to pull devices back into sync without sudden, popping audio seek actions.
*   **📡 Hybrid Dual Connectivity Network**:
    *   **WebRTC Peer-to-Peer**: Connects separate devices directly with ultra-low latency via `PeerJS` cloud signaling, complete with automatic chunked file transfer to share local custom audio files instantly.
    *   **BroadcastChannel Fallback**: Offers instantaneous cross-tab synchronization with sub-millisecond precision for easy testing on a single machine.
*   **🔊 3D Spatial Acoustic Panner**: An interactive spatial stage that allows dragging and dropping speakers (connected devices) relative to a central listener, dynamically configuring individual stereo balances and volume attenuation based on physical space coordinates.
*   **✨ Interactive Neon Visualizers**: Real-time canvas rendering featuring circular frequency bars, spectrum waveforms, and floating vector background particles.

---

## 🛠️ The Core Engineering Behind SyncWave

### 1. NTP-Style Time Alignment Engine
To align audio playback across separate machines with independent system clocks, we implement a lightweight, real-time variant of the Network Time Protocol (NTP) over our WebRTC data channel or BroadcastChannel.

Peers continuously ping the host to calculate the round-trip time (RTT) and phase clock offset ($\theta$):

```
Client (t0) -------- PING --------> Host (t1)
                                      |
Client (t3) <------- PONG --------- Host (t2)
```

The mathematical formulas calculated in `app.js` are:

$$\text{RTT} = (t_3 - t_0) - (t_2 - t_1)$$

$$\theta = \frac{(t_1 - t_0) + (t_2 - t_3)}{2}$$

By calculating the clock offset ($\theta$), the client can convert its local time into the host's system time:

$$\text{Time}_{\text{host\_eq}} = \text{Time}_{\text{client}} + \theta$$

Using the host's last reported audio position ($A_{\text{host}}$) at host-time ($T_{\text{host}}$), the client predicts the target audio play position ($A_{\text{target}}$):

$$A_{\text{target}} = A_{\text{host}} + \left(\frac{\text{Time}_{\text{host\_eq}} - T_{\text{host}}}{1000}\right)$$

---

### 2. Precision Phase steering (Drift Correction)
To keep the audio synchronized without annoying pops or clicks caused by constantly seeking the track, SyncWave steering behaves as a phase-locked loop (PLL):

*   **$\text{Drift} \le 15\text{ms}$**: Perfectly locked. No action taken (`playbackRate = 1.0`).
*   **$15\text{ms} < \text{Drift} \le 200\text{ms}$**: Linear Phase-Steer. If the client is behind, it sets `playbackRate = 1.025` (speeds up playback by 2.5%). If ahead, it sets `playbackRate = 0.975`. This gently pulls the audio back into phase inaudibly.
*   **$\text{Drift} > 200\text{ms}$**: Hard Seek. Fades out volume using a Web Audio `GainNode` ramp, snaps to the correct position, and fades back in within 150ms to prevent clicks or popping noises.

---

### 3. Distributed Spatial Surround Sound (Spatial Panner)
If you place multiple devices in a room, you can drag their virtual representations on the **Acoustic Room Panner** stage grid relative to the listener. 

Each device calculates its own spatial configuration:
1.  **Distance Attenuation**: Sound volume decreases with distance from the central listener ($D_{\text{max}}$ represents the stage scale):
    $$\text{Volume} = \text{Volume}_{\text{base}} \times \max\left(0.15, 1 - \frac{\text{Distance}}{D_{\text{max}}} \times 0.75\right)$$
2.  **Stereo Panning**: Adjusts the balance of the left/right speakers based on horizontal offset $dx$:
    $$\text{Pan} = \max\left(-1.0, \min\left(1.0, \frac{dx}{\text{Radius}_{\text{stage}}}\right)\right)$$

This effectively converts a cluster of browser nodes into a physical, customized spatial surround array!

---

## 🚀 How to Run and Test

Since SyncWave is built with standard HTML5, CSS, and Vanilla Javascript, it requires no complex compiler pipelines or setup processes.

### Method A: Single Machine Cross-Tab Test (Easiest & Fastest!)
1.  Open the `index.html` file in a browser (e.g. Chrome).
2.  In the welcome screen, configure the node as **Host Node**.
3.  Open a second browser tab or an incognito window with the same `index.html` link.
4.  Configure the second instance as a **Client Speaker**.
5.  In **both tabs**, go to the **CONNECTION & DISCOVERY** panel and click the **LOCAL TABS** button.
6.  On the Host tab, click **INITIALIZE SYNC ROOM** to generate a room code.
7.  Copy the code, go to the Client tab, paste it into the **Join Room Code** field, and click **JOIN**.
8.  Press **Play** on the Host tab. Both tabs will play in perfect, zero-latency sync! Drag the client node or listener on the grid in either tab to hear the spatial surround sound update in real time!

### Method B: Cross-Device Testing (True Hardware Demo)
1.  Host `index.html` on a local web server (e.g., using Python: `python -m http.server 8000` or a live server tool).
2.  Open the website on your main computer, select **Host Node**, keep the tab on the **WEBRTC ROOM** tab, and click **INITIALIZE SYNC ROOM**.
3.  Open the URL on your mobile phone or tablet (on the same or a different network), select **Client Speaker**, type the 6-character room code in the **WEBRTC ROOM** panel, and tap **JOIN**.
4.  Once connected, press Play on the Host computer. Your mobile devices will stream, sync, and play the audio perfectly in phase with the host!

---

## 🛠️ Technology Stack & Dependencies

*   **HTML5 / Semantic Layouts**: Standard modern structure.
*   **Vanilla CSS3**: Tailored design system, animations, HSL glow effects, glassmorphic panels.
*   **Web Audio API**:
    *   `AudioContext`
    *   `MediaElementAudioSourceNode`
    *   `StereoPannerNode` (Spatial audio control)
    *   `GainNode` (Anti-click transitions and attenuation)
    *   `AnalyserNode` (Real-time spectrum data extraction)
*   **PeerJS (WebRTC)**: Free Peer-to-Peer signaling for cross-device browser communication.
*   **BroadcastChannel API**: Sub-millisecond browser tab message broker.
*   **HTML5 Canvas API**: Rendering of visualizers and vector particle grids.
