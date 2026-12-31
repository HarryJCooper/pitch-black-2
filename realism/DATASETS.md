# Commercially Usable Measured Impulse Response Datasets

> **Not checked at the source unless listed here. Don't tune to anything else on this page.** Antigravity agents wrote it, and one of them later made up part of a table (see the end). From now on every number needs its page or figure, and nothing is used until a person or Claude has read it there or matched it to a second source.
>
> Read at the source: the wide, low places at the end of this page. The numbers our own checks use have their own list in LONG.md, SIZES.md and UNSCORED.md. Everything else here (licences, sizes, distances, microphones) is an agent's word: open the dataset's page before using it.

Research survey of measured acoustic impulse response (IR / RIR / BRIR / SRIR) datasets whose licence permits commercial use (CC BY, CC BY-SA, CC0, MIT, Apache 2.0). Non-commercial (`NC`), unclear, and simulated-only datasets are excluded (see the [Excluded and Unverifiable Candidates](#excluded-and-unverifiable-candidates) section at the bottom).

Every dataset below was checked by opening its own canonical web page (and, where hosted on Zenodo/Figshare/GitHub, its metadata endpoint) without downloading any audio. Fields that could not be confirmed from the dataset's own page or linked documentation/papers are marked **Could not confirm**.

> **Already in `realism/measured.json` (CC BY 4.0, not duplicated below):** St. Nicholas Chapel in Aachen Cathedral (`https://zenodo.org/records/23312556`), ChurchIR — Santi Marcellino e Pietro in Cremona (`https://zenodo.org/records/14901751`), Detmold University of Music (`https://zenodo.org/records/4116247`), and Aalto OK5 25 spaces (`https://zenodo.org/records/18622201`).

> **Note on ShareAlike (`CC BY-SA 4.0`):** `CC BY-SA 4.0` allows commercial use, including internal benchmarking and testing, but requires any redistributed adapted derivative of the recordings themselves to carry the same licence. Datasets under `CC BY-SA 4.0` are explicitly flagged below.

---

## Summary Matrix

| Priority | Dataset | Licence | Mic Type | Sizes & Distances | Files & Size |
|---|---|---|---|---|---|
| Doorways & coupled rooms | [Aalto Room Transition Dataset (RTD)](#1-aalto-room-transition-dataset-rtd--coupled-rooms) | CC BY 4.0 | Eigenmike em32 (32-ch SMA) | Yes (scaled illustrations + 5 cm grid) | 17 files, 18.59 GB |
| Doorways & coupled rooms; corridor | [TU Ilmenau IOT-SRIR](#2-tu-ilmenau-iot-srir-indoor-outdoor-transition) | CC BY 4.0 | Open spherical mic array (exact model unconfirmed) | Yes (floor plan + dimensions + coordinates) | 4 files, 1.84 GB |
| Doorways & coupled rooms; diffraction; halls | [BRAS (TU Berlin / RWTH Aachen)](#3-bras--benchmark-for-room-acoustical-simulation) | CC BY-SA 4.0 | FABIAN dummy head + omni (exact omni unconfirmed) | Yes (3D geometries & positions) | 19 files, ~9.92 GB |
| Corridors (with grid) | [TU Graz Corridor & Classroom](#4-tu-graz-dataset-of-room-impulse-responses-for-realistic-speech-data) | CC BY 4.0 | 16-ch circular array (Primo EM172-Z1) | Partial (30 cm grid + SLAM maps; exact L×W×H unconfirmed) | 1 zip, 17.5 GB |
| Corridors, stairway, large church | [Aachen Impulse Response (AIR) v1.4](#5-aachen-impulse-response-air-database-v14) | MIT | KEMAR dummy head + omni / phone mics | Partial (ground area / paper Appendix A; exact full set unconfirmed) | 1 zip, 202.7 MB |
| Stairwell, large lecture/conf rooms | [BUT Speech@FIT ReverbDB](#6-but-speechfit-reverb-database-but-reverbdb) | CC BY 4.0 (page) / Apache 2.0 (README) | 31 microphones per room (exact model unconfirmed) | Yes (dimensions, volume, Cartesian & polar coordinates) | 1 tgz (RIR-only), 8.7 GB |
| Building lobby & rooms | [ACE Challenge Corpus](#7-ace-challenge-corpus-imperial-college-london) | CC BY 4.0 | Single-ch, laptop 2-ch, mobile 3-ch, cruciform 5-ch, linear 8-ch, Eigenmike em32 | Yes (dimensions & approximate positions) | 12 files, 24.46 GB (RIR subsets 417 MB–14.17 GB) |
| Streets, courtyards, corners (scale model) | [RWTH Aachen EDGE Database](#8-rwth-aachen-edge-database-urban-diffraction-scale-models) | CC BY-SA 4.0 | Scale-model mics (exact model unconfirmed) | Yes (3D CAD models & metadata) | 6 files, 2.30 GB |
| Open-air stone theatre / courtyard-like | [Ancient Open-Air Theatre of Tyndaris](#9-acoustic-measurements-in-the-ancient-open-air-theatre-of-tyndaris) | CC BY 4.0 | Schoeps CMC 5-U (omni) | Yes (paper Fig. 2 & distances) | 26 WAV files, 57.4 MB |
| Courtyard (brick) | [Sadiquecat — Albi Brick Courtyard (Freesound)](#10-sadiquecat--albi-brick-courtyard-freesound) | CC0 1.0 | Rode NT5-o (omni) | Partial (~4×12 m stated; exact distance unconfirmed) | 1 WAV file, size unconfirmed |
| Street / residential buildings | [newlocknew — Residential Area Street (Freesound)](#11-newlocknew--street-and-forest-cc0-subset-freesound) | CC0 1.0 (subset only) | Tascam DR-05x (stereo) | Partial (forest distances 10–40 m; street dims unconfirmed) | 4 CC0 WAV files, ~5.3 MB |
| Tunnels / underpasses | [djericmark — PASSIN' ME BY Underpasses (Freesound)](#12-djericmark--passin-me-by-underpass-impulse-responses-freesound) | CC0 1.0 | Zoom H2n (Mid-Side / stereo) | No (not published) | 11 WAV files, ~11.73 MB |
| Tunnels & small forest | [modusmogulus — 300 m Steel Tunnel, Overpass & Forest (Freesound)](#13-modusmogulus--300-m-steel-tunnel-overpass--small-forest-freesound) | CC0 1.0 | Tascam Portacapture X8 (stereo) | Partial (10×3×300 m steel tunnel stated; distances unconfirmed) | 5 WAV files, ~41.50 MB |
| Tunnels (concrete) | [recordinghopkins — Concrete Tunnel 01–07 (Freesound)](#14-recordinghopkins--concrete-tunnel-0107-freesound) | CC BY 4.0 | Could not confirm (stereo) | No (not published) | 7 WAV files, ~8.89 MB |
| Tunnels, stairs, clearing | [allistersandwich — Impulse_Response_collection (Freesound)](#15-allistersandwich--impulse_response_collection-freesound) | CC BY 4.0 | Zoom H2n (Mid-Side) | Partial (2×100 m tunnel, 5 m to brick wall stated; others unconfirmed) | ≥14 WAV files, total size unconfirmed |
| Forests (5–20 m) & cathedral | [Nox_Sound — IR - Impulse_Response Pack (Freesound)](#16-nox_sound--ir---impulse_response-pack-freesound) | CC0 1.0 | Rode NT4 (forests), Sony PCM-D100 (cathedral) | Partial (5 m, 10 m, 20 m distances; room sizes unconfirmed) | 10 WAV files, ~5.50 MB |
| Forests (winter) | [greybrother01 — Winter Forest 01–05 (Freesound)](#17-greybrother01--winter-forest-0105-freesound) | CC0 1.0 | Could not confirm (stereo) | Partial (20–100 ft source distance stated) | 5 WAV files, ~3.63 MB |
| Large hard hall (~2.1 s) | [Huddersfield 360° BRIR — St. Paul's Hall](#18-360-brir-database-for-6dof--st-pauls-concert-hall-huddersfield) | CC BY 4.0 | Neumann KU100 + Sennheiser Ambeo (FOA) + omni | Yes (16×30×13 m in paper; distances in naming) | 1 zip, 6.55 GB |
| Large hard hall (~2.1 s) | [Huddersfield MAIR Library — St. Paul's Hall](#19-huddersfield-mair-library--st-pauls-concert-hall) | CC BY 4.0 | 40+ arrays (Sennheiser/Neumann, FOA, dummy head) | Yes (16×30×13 m, array positions in User Guide PDF) | 1,854 files (1,837 WAVs), 974.05 MB |
| Large hall (~1.7–1.8 s) | [TH Köln — WDR Broadcast Studios (Klaus-von-Bismarck-Saal)](#20-th-köln--wdr-broadcast-studios-klaus-von-bismarck-saal) | CC BY 4.0 | Neumann KU100 + VariSphear SMA + stereo mics | Yes (in TMT 2012 papers: LBS ~6,500 m³, SBS ~1,250 m³) | 99 files, 25.50 GB |
| Concert hall (string acoustics) | [Arvedi Auditorium, Cremona](#21-the-sound-of-the-violins-home--arvedi-auditorium-cremona) | CC BY 4.0 | 8-capsule spherical microphone arrays | Yes (measurement geometry included; hall ~5,300 m³) | 1 zip, 903.98 MB |
| Large lecture hall (Audimax, ~1.0 s) | [TH Köln — High-Resolution SRIR Database](#22-th-köln--high-resolution-spatial-room-impulse-response-database) | CC BY 4.0 | VariSphear 2702-pt SMA + Neumann KU100 + Earthworks M30 | Yes (floor plans included; Audimax 2,560 m³) | 58 files, 24.35 GB |
| Broadcast studios (MV4, MV5) | [BBC Maida Vale Impulse Response Dataset](#23-bbc-maida-vale-impulse-response-dataset) | CC BY 3.0 | Eigenmike (3rd-order HOA) + KEMAR + ISO-3382 omni | Yes (room READMEs & 2022 MDPI paper) | 5 files, 3.93 GB |
| Historic auditorium | [Niels Bohr Institute — Auditorium A](#24-niels-bohr-institute--auditorium-a) | CC BY 4.0 | Eigenmike em32 + robotic-arm line mic | Partial (volume ~126 m³ + positions in HDF5/SOFA; exact L×W×H unconfirmed) | 4 files, 1.42 GB |
| 14 diverse rooms | [University of Rochester RIR Dataset](#25-university-of-rochester-room-impulse-response-dataset) | CC BY 4.0 | Single omni mic (calibration curve included; exact model unconfirmed) | Partial (general layout diagrams per room; exact coords unconfirmed) | 9 files (1 main zip), 99.25 MB |

---

## 1. Doorways and Coupled Rooms

### 1. Aalto Room Transition Dataset (RTD) — Coupled Rooms
- **Exact link:** `https://zenodo.org/records/7848561` (DOI: `10.5281/zenodo.7848561`, v1.4)
- **Licence name:** Creative Commons Attribution 4.0 International (`cc-by-4.0`)
- **Licence sentence as shown on page:** *"The Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited."*
- **What was measured:** Measured spatial room impulse responses (SRIRs) across four coupled room pairs at Aalto University: *Meeting Room to Hallway*, *Office to Anechoic Chamber*, *Office to Kitchen*, and *Office to Stairwell*. Each transition has 101 receiver positions at 5 cm intervals from 2.5 m inside the first room through the doorway to 2.5 m inside the second room, repeated for 4 loudspeaker positions per pair (2 per room: one maintaining continuous line-of-sight, one occluded / no line-of-sight). v1.4 provides denoised SOFA files (un-denoised WAVs are in earlier Zenodo versions).
- **Microphone type:** mh acoustics Eigenmike em32 (32-capsule spherical microphone array, 4th-order spherical harmonics); source was a Genelec 8331A coaxial loudspeaker.
- **Room sizes and distances published:** Yes — scaled illustrations of room geometries and source positions are included in `PLOTS.zip`, receiver spacing is fixed at 5 cm over a 5.0 m line across each doorway, and `SourcePosition` coordinates are stored in the SOFA files (`SingleRoomDRIR` convention).
- **Number of files and download size:** 17 files (16 individual `.sofa` files of ~1.13–1.20 GB each + `PLOTS.zip` 4.44 MB), total **18.59 GB** (18,587.80 MB).

### 2. TU Ilmenau IOT-SRIR (Indoor-Outdoor Transition)
- **Exact link:** `https://zenodo.org/records/14992858` (DOI: `10.5281/zenodo.14992858`)
- **Licence name:** Creative Commons Attribution 4.0 International (`cc-by-4.0`)
- **Licence sentence as shown on page:** *"The Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited."*
- **What was measured:** Spatial room impulse responses across an indoor-outdoor doorway transition at the side entrance of the Kirchhoffbau building, TU Ilmenau: an indoor stone-tiled hallway with an adjacent 4-storey staircase coupled through a fully open doorway to an outdoor walkway leading to partially covered bicycle racks. Measured at 43 receiver positions (2 repetitions each), spaced 0.20 m within ±2.20 m of the doorway aperture and 0.50 m elsewhere, with two stationary sources (indoor & outdoor, Geithain RL906) plus a moving source (Genelec 8010A at 1.20 m / 30° offset).
- **Microphone type:** Open spherical microphone array. **Could not confirm** the exact microphone array model/capsule count from the Zenodo description alone (details are inside `Measurement_Overview.pdf`).
- **Room sizes and distances published:** Yes — the description publishes exact indoor area (68.46 m²), ceiling height (4.09 m), volume (~250 m³ excluding staircase), glass area (~20.50 m²), outdoor span (7.10 m from aperture, 0.40 m door-frame cover), receiver spacings (0.20 m / 0.50 m), and `Measurement_Overview.pdf` contains a floor plan with all receiver and loudspeaker positions/orientations.
- **Number of files and download size:** 4 files (`TUIL-Kirchhoff-West-Indoor-Outdoor-2024.zip` 1.82 GB, `Pictures.zip` 16.18 MB, `Measurement_Report_Directivity_Geithain_RL906.pdf` 1.50 MB, `Measurement_Overview.pdf` 0.42 MB), total **1.84 GB** (1,840.78 MB).

### 3. BRAS — Benchmark for Room Acoustical Simulation
- **Exact link:** `https://doi.org/10.14279/depositonce-6726.3` (resolves to TU Berlin DepositOnce item `38410727-febb-4769-8002-9c710ba393c4`)
- **Licence name:** Creative Commons Attribution-ShareAlike 4.0 International (`CC BY-SA 4.0`) — *commercial use allowed, ShareAlike applies to redistributed adaptations*.
- **Licence sentence as shown on page:** The item page displays the licence icon/link titled *"Creative Commons Attribution ShareAlike (CC BY-SA)"* pointing to `https://creativecommons.org/licenses/by-sa/4.0/` with the DepositOnce template disclaimer *"Except where otherwise noted, this item's license is described as"* and metadata field `dc.rights.uri: https://creativecommons.org/licenses/by-sa/4.0/`.
- **What was measured:** Seven controlled acoustic reference scenes (`RS1`–`RS7`: single reflection, reflection sequence, higher-order reflections, reflector array, **diffraction around an infinite wedge (`RS5`)**, **diffraction around a finite body (`RS6`)**, multiple diffraction (`RS7`)) plus four complex rooms (`CR1`–`CR4`: **`CR1` coupled rooms linked by a variable open door**, `CR2` seminar room, **`CR3` chamber music hall**, **`CR4` auditorium**). Directly relevant to doorways/coupled rooms, corner/edge diffraction, and large halls.
- **Microphone type:** FABIAN head-and-torso simulator (binaural BRIRs) and omnidirectional measurement microphone (RIRs); **could not confirm** the exact omnidirectional microphone model without opening `Documentation.pdf`. Sources include ITA dodecahedron, Genelec 8020c, and QSC K8.
- **Room sizes and distances published:** Yes — full 3D room geometries, surface absorption/scattering descriptions (`3_surface_descriptions.zip`), and exact source/receiver coordinates are published for every scene.
- **Number of files and download size:** 19 files (individual scene zips from 3.72 MB to 748.74 MB plus source/receiver directivities and `Documentation.pdf`), total **~9.92 GB** (`CR1` coupled rooms is 371.39 MB; `CR3` is 705.6 MB; `CR4` is 748.74 MB; `RS5`–`RS7` diffraction scenes are 28.70 MB combined).

---

## 2. Corridors with Turns, Stairwells, and Edge Diffraction

*(See also **IOT-SRIR** [#2] for hallway + 4-storey staircase, **BRAS** [#3] for `RS5`/`RS6` wedge/edge diffraction, and **RWTH Aachen EDGE** [#8] below for urban corners and street canyons.)*

### 4. TU Graz Dataset of Room Impulse Responses for Realistic Speech Data
- **Exact link:** `https://doi.org/10.3217/f6q9h-fc803` (TU Graz Repository, v2, 2024)
- **Licence name:** Creative Commons Attribution 4.0 International (`CC BY 4.0`)
- **Licence sentence as shown on page:** *"Creative Commons Attribution 4.0 International — The Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited."*
- **What was measured:** Real-world directional multi-channel RIRs recorded on a fine 30 cm spatial grid by an autonomous robot rotating a Visaton FR-58 loudspeaker through 4 cardinal headings (0°, 90°, 180°, 270°) in a **large corridor** (210 grid positions × 4 directions = 840 directional RIRs) and a classroom. **Could not confirm** whether the corridor includes a 90° turn without inspecting Figure 2 of the accompanying *Data in Brief* paper (`PMC10912595`).
- **Microphone type:** Custom 16-channel circular microphone array using Primo EM172-Z1 electret capsules (with Audix APS910 phantom adapters).
- **Room sizes and distances published:** Partial — 30 cm grid coordinates and robot SLAM floor-plan maps are published in the dataset and *Data in Brief* paper (`PMC10912595`); **could not confirm** whether exact wall-to-wall metre dimensions or RT60 tables are printed separately.
- **Number of files and download size:** 1 archive (`rir_dataset.zip`), **17.5 GB**.

### 5. Aachen Impulse Response (AIR) Database v1.4
- **Exact link:** `https://www.iks.rwth-aachen.de/en/research/tools-downloads/databases/aachen-impulse-response-database/`
- **Licence name:** MIT License
- **Licence sentence as shown on page:** *"For license information see the included MIT license file."* (**Note:** the full MIT text is inside `air_database_release_1_4.zip` and was not downloaded; the official RWTH Aachen IKS page explicitly states MIT.)
- **What was measured:** Binaural (BRIR) and omnidirectional/phone RIRs across a **corridor**, a **stairway** (multi-flight with turns), **Aula Carolina Aachen** (former church, 570 m² ground area, high ceiling, mid-frequency RT60 ≈ 3.0 s), lecture room, meeting room, office, and booth; recordings made both with and without dummy head, plus azimuth-varying sets.
- **Microphone type:** KEMAR dummy head (binaural BRIRs), omnidirectional measurement microphone (without head), and mock-up phone microphones. **Could not confirm** the exact free-field omni mic model from the webpage alone.
- **Room sizes and distances published:** Partial — Aula Carolina ground area (570 m²) is stated on the webpage; room dimensions and source-receiver distances for the rooms are published in the foundational papers (Jeub et al., DSP 2009 / ICA 2010), though **could not confirm** exact stair/corridor dimensions directly from the webpage.
- **Number of files and download size:** 1 archive (`air_database_release_1_4.zip`, containing `.mat` and `.wav` versions plus MATLAB loaders), **202.65 MB** (202,650,373 bytes via HTTP `HEAD`). **Could not confirm** exact inner WAV file count without downloading the archive.

### 6. BUT Speech@FIT Reverb Database (BUT ReverbDB)
- **Exact link:** `https://speech.fit.vutbr.cz/software/but-speech-fit-reverb-database`
- **Licence name:** Creative Commons Attribution 4.0 International (`CC BY 4.0`) on the dataset webpage; linked `read_me.txt` (dated v0.2, 2018) carries **Apache License, Version 2.0**. Both allow commercial use. *(Note: the separate 117 GB LibriSpeech/NIST/HUB5 retransmission packages include third-party speech data with their own licences; use the RIR-only archive.)*
- **Licence sentence as shown on page:** *"The database has CC-BY 4.0 license and you can download it here"* (webpage); *"Licensed under the Apache License, Version 2.0 (the 'License'); you may not use this file except in compliance with the License."* (`http://merlin.fit.vutbr.cz/ReverbDB/read_me.txt`).
- **What was measured:** 9 rooms at Brno University of Technology (16 kHz, 16-bit mono WAV, exponential sine sweep), notably including a **14.2 m-tall stairwell (`L227`, 6.2×2.6×14.2 m, 229 m³, RT60 ≈ 1.85 s)**, a long **conference room (`CR2`, 28.2×11.1×3.3 m, 1,033 m³, RT60 ≈ 1.59 s)**, two **L-shaped / non-block lecture rooms (`D105` ~2,000 m³ RT60 ≈ 1.13 s; `E112` ~900 m³ RT60 ≈ 1.17 s)**, plus 3 offices, 1 meeting room, and 1 hotel room. 31 microphones × 2–10 loudspeaker positions per room (1,426+ RIRs across the 9 rooms).
- **Microphone type:** 31 microphones per room (mixed array/electret/MEMS mics; **could not confirm** exact capsule models from the webpage/README without checking the IEEE JSTSP 2019 paper).
- **Room sizes and distances published:** Yes — exact room dimensions, volumes, and pre-calculated Cartesian and polar coordinates (absolute and relative speaker-to-mic distances) are published in `env_meta.txt` / `mic_meta.txt` (note: `read_me.txt` warns that `CR2` measured positions have known errors and should not be trusted).
- **Number of files and download size:** 1 archive (`BUT_ReverbDB_rel_19_06_RIR-Only.tgz`), **8.7 GB** (exact inner file count **could not confirm** without downloading; table shows 31 × 46 = 1,426 mic-speaker RIR combinations plus silences and metadata).

### 7. ACE Challenge Corpus (Imperial College London)
- **Exact link:** `https://zenodo.org/records/6257551` (DOI: `10.5281/zenodo.6257551`)
- **Licence name:** Creative Commons Attribution 4.0 International (`cc-by-4.0`)
- **Licence sentence as shown on page:** *"The Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited."*
- **What was measured:** 48 kHz, 16-bit WAV RIRs (plus ambient, fan, and babble noise) measured in 7 real rooms at Imperial College London: 2 offices, 2 meeting rooms, 2 lecture rooms, and a **building lobby**. Includes fullband and ISO-266 band T60 and DRR ground truth.
- **Microphone type:** Six microphone configurations per room: single-channel (cruciform ch 1), 2-channel laptop (Chromebook), 3-channel mobile, 5-channel cruciform, 8-channel linear, and 32-channel spherical array (Eigenmike em32).
- **Room sizes and distances published:** Yes — the Zenodo description explicitly states *"Room dimensions and approximate positions of microphones and sources"* are included in `ACE_Corpus_Data.tbz2` / documentation PDFs.
- **Number of files and download size:** 12 files on Zenodo totaling **24.46 GB** (24,464.16 MB); individual RIR+noise archives can be downloaded separately (Single-channel 417.2 MB, Chromebook 1.05 GB, Mobile 1.59 GB, Cruciform 2.84 GB, Linear 8-ch 4.24 GB, EM32 14.17 GB).

---

## 3. Courtyards, Streets, and Urban Diffraction

### 8. RWTH Aachen EDGE Database (Urban Diffraction Scale Models)
- **Exact link:** `https://zenodo.org/records/21264202` (DOI: `10.5281/zenodo.21264202`)
- **Licence name:** Creative Commons Attribution-ShareAlike 4.0 International (`cc-by-sa-4.0`) — *commercial use allowed, ShareAlike applies to redistributed adaptations*.
- **Licence sentence as shown on page:** *"Permits almost any use subject to providing credit and license notice. Frequently used for media assets and educational materials. The most common license for Open Access scientific publications. Not recommended for software."* (And in `README.md`: *"This data is shared under CC BY-SA 4.0 license, https://creativecommons.org/licenses/by-sa/4.0/ see `LICENSE` for details."*)
- **What was measured:** Physical acoustic scale-model impulse response measurements conducted in the anechoic chamber of IHTA, RWTH Aachen University across **17 prototypical urban environments (`UE00`–`UE16`)** (street canyons, building corners/edges, courtyards) designed specifically to validate sound propagation and **edge diffraction** models. *(Caveat: these are physical scale-model measurements, so frequencies/times are scaled by the model factor.)*
- **Microphone type:** **Could not confirm** exact scale-model microphone model or scale factor without opening the 240 MB `EDGE-Database.pdf`.
- **Room sizes and distances published:** Yes — 3D CAD geometry files, metadata, and photographs are included for every scene `UE00`–`UE16`.
- **Number of files and download size:** 6 files (`EDGE-Database.zip` 2.06 GB, `EDGE-Database.pdf` 240.1 MB, `LICENSE`, `README.md`, `metadata.jsonld`, `CITATION.cff`), total **2.30 GB** (2,303.30 MB).

### 9. Acoustic Measurements in the Ancient Open-Air Theatre of Tyndaris
- **Exact link:** `https://zenodo.org/records/7928804` (DOI: `10.5281/zenodo.7928804`)
- **Licence name:** Creative Commons Attribution 4.0 International (`cc-by-4.0`)
- **Licence sentence as shown on page:** *"The Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited."*
- **What was measured:** Outdoor acoustic impulse responses measured in the ancient stone open-air theatre of Tyndaris (Sicily, Italy) by Politecnico di Torino using both a dodecahedron loudspeaker and firecrackers across 2 source positions (`S1`, `S2`) and receiver positions (`R1`–`R9` along three radial axes of the stone *cavea*). Mean outdoor reverberation time $T_{20}$ (0.5–1 kHz) ≈ 0.57 s.
- **Microphone type:** Schoeps CMC 5-U omnidirectional microphone (from the linked open-access paper, *Applied Sciences* 2020, `10.3390/app10165680`).
- **Room sizes and distances published:** Yes — receiver and source layout/positions and distances are published in Figure 2 and Section 2 of the linked paper (`https://www.mdpi.com/2076-3417/10/16/5680`; e.g., $S_1$ 1 m from orchestra centre, $S_2$ 6.6 m behind $S_1$, mics at 1.2 m height).
- **Number of files and download size:** 26 individual `.wav` files (dodecahedron and firecracker takes per source-receiver pair), total **57.40 MB**.

### 10. Sadiquecat — Albi Brick Courtyard (Freesound)
- **Exact link:** `https://freesound.org/people/Sadiquecat/sounds/862014/`
- **Licence name:** Creative Commons 0 (`CC0 1.0 Universal`)
- **Licence sentence as shown on page:** *"Creative Commons 0: You can copy, modify, distribute and perform the sound, even for commercial purposes, all without the need of asking permission to the author."*
- **What was measured:** Single outdoor balloon-pop / handclap impulse response recorded at the back end of a brick-enclosed courtyard ("La Cheminée" art exhibition, 5 Rue Sainte-Marie, Albi, France) under clear sky / no wind (32-bit, 192 kHz, trimmed & normalized; note author mentions distant pigeon noise). *(Note: only this verified real courtyard sound is listed; the parent pack `43247` mixes in unrelated synthetic/experimental audio.)*
- **Microphone type:** Rode NT5-o (omnidirectional capsule) into Tascam FR-AV2.
- **Room sizes and distances published:** Partial — courtyard size stated as approximately **4 × 12 m** surrounded by bricks, balloon popped under tripod; wall height and exact wall distances **could not confirm**.
- **Number of files and download size:** 1 `.wav` file; exact file size **could not confirm** from the truncated page scrape (typically a few MB at 192 kHz).

### 11. newlocknew — Street and Forest CC0 Subset (Freesound)
- **Exact link:** Parent pack `https://freesound.org/people/newlocknew/packs/39289/` — **WARNING: mixed licences and mixed real/designed files in this pack.** Only the 4 individually verified **CC0 1.0** measured files below qualify:
  - Street / residential area: `https://freesound.org/people/newlocknew/sounds/816877/` (`IR_Residential Area.5-Storey Residential Buildings 2_EM`, 1.3 MB)
  - Forest at 10 m: `https://freesound.org/people/newlocknew/sounds/779204/` (`IR_In The Forest.Distance 10m.Front 1-2_EM`, 1.3 MB)
  - Forest at 30 m: `https://freesound.org/people/newlocknew/sounds/779205/` (`IR_In The Forest.Distance 30m.Front 2_EM`, 1.2 MB)
  - Forest at 40 m: `https://freesound.org/people/newlocknew/sounds/779206/` (`IR_In The Forest.Distance 40m.Front 1_EM`, 1.5 MB)
  - *(Excluded from the same pack: `748143` Forest 70–80 m, `735933` Bridge Arch, `741441` Next Room, and `711236` Orthodox Church are **CC BY-NC 4.0**; `887459` and `874950` are algorithmic/designed.)*
- **Licence name:** Creative Commons 0 (`CC0 1.0 Universal`) — verified on each of the 4 URLs above.
- **Licence sentence as shown on page:** *"Creative Commons 0: You can copy, modify, distribute and perform the sound, even for commercial purposes, all without the need of asking permission to the author."*
- **What was measured:** Real-world outdoor impulse responses near Yekaterinburg, Russia: (1) street/yard acoustics standing between a long 5-storey residential building and a school stadium with a lawn/sidewalk strip between them; (2) birch-pine forest 100–150 m from the forest edge at 10 m, 30 m, and 40 m distances. Post-processed/cleaned.
- **Microphone type:** Tascam DR-05x (built-in stereo omnidirectional condensers).
- **Room sizes and distances published:** Partial — forest source-mic distances (10 m, 30 m, 40 m) and depth into forest (100–150 m) are stated; exact street width/building height in metres **could not confirm**.
- **Number of files and download size:** 4 verified CC0 `.wav` files, total **~5.3 MB**.

---

## 4. Tunnels and Underpasses

*(Peer-reviewed institutional CC BY/CC0 datasets of real full-scale acoustic tunnel IRs are virtually absent from Zenodo/Figshare; OpenAIR's railway/mine tunnels could not be verified because `openair.hosted.york.ac.uk` failed TLS. The four Freesound collections below are verified CC0 / CC BY 4.0 real-world tunnel and underpass measurements.)*

### 12. djericmark — PASSIN' ME BY (Various Underpass Impulse Responses) (Freesound)
- **Exact link:** `https://freesound.org/people/djericmark/packs/40442/`
- **Licence name:** Creative Commons 0 (`CC0 1.0 Universal`) — verified across all 11 sounds (`724018`–`724027`, `732888`).
- **Licence sentence as shown on page:** *"Creative Commons 0: You can copy, modify, distribute and perform the sound, even for commercial purposes, all without the need of asking permission to the author."*
- **What was measured:** 11 measured underpass impulse responses captured using sine sweeps (48 kHz, 16-bit stereo WAV): Boca Underpass (Boca Raton, FL — multiple takes from 4.0 s to 13.7 s), El Monte Underpass (Los Angeles, CA, 5.0 s, Mid-Side), Palm Underpass (3.2 s), and Combination Underpass (1.3 s).
- **Microphone type:** Zoom H2n (Mid-Side / stereo; confirmed on El Monte take; **could not confirm** whether every Boca take used the exact same recorder).
- **Room sizes and distances published:** No — tunnel dimensions and exact source-receiver distances are not published.
- **Number of files and download size:** 11 `.wav` files, total **~11.73 MB**.

### 13. modusmogulus — 300 m Steel Tunnel, Overpass Tunnel & Small Forest (Freesound)
- **Exact link:**
  - Pack (`42302`, mixed with hardware spring/plate IRs — select only the real space takes): `https://freesound.org/people/modusmogulus/packs/42302/`
    - 300 m steel tunnel (raw/full): `https://freesound.org/people/modusmogulus/sounds/846025/` (`10x3x300m`, 17.0 MB)
    - 300 m steel tunnel (normalized): `https://freesound.org/people/modusmogulus/sounds/846029/` (5.5 MB)
    - Overpass tunnel: `https://freesound.org/people/modusmogulus/sounds/843276/`
    - Large concrete parking hall (Finland): `https://freesound.org/people/modusmogulus/sounds/843277/`
  - Small forest (Tampere, Finland, whip crack, 192 kHz 32-bit float): `https://freesound.org/people/modusmogulus/sounds/797840/` (6.6 MB)
- **Licence name:** Creative Commons 0 (`CC0 1.0 Universal`) — verified on all 5 sound pages.
- **Licence sentence as shown on page:** *"Creative Commons 0: You can copy, modify, distribute and perform the sound, even for commercial purposes, all without the need of asking permission to the author."*
- **What was measured:** High-resolution (192 kHz, 32-bit float) balloon-pop impulse responses inside a ~10 × 3 × 300 m suspended-steel-plate tunnel, an overpass tunnel, and a large parking hall in Finland, plus a specialty-whip impulse response in a small forest in Tampere, Finland.
- **Microphone type:** Tascam Portacapture X8 (built-in stereo mics confirmed on `846025`; **could not confirm** mic capsule mode on the other takes).
- **Room sizes and distances published:** Partial — the 300 m steel tunnel dimensions are stated as **10 × 3 × 300 m**; source-receiver distances and dimensions of the overpass tunnel / parking hall / forest **could not confirm**.
- **Number of files and download size:** 5 verified real-space `.wav` files, total **~41.50 MB**.

### 14. recordinghopkins — Concrete Tunnel 01–07 (Freesound)
- **Exact link:** `https://freesound.org/people/recordinghopkins/packs/11031/` (tunnel sounds `175357`–`175363`, e.g., `https://freesound.org/people/recordinghopkins/sounds/175360/`)
- **Licence name:** Creative Commons Attribution 4.0 International (`Attribution 4.0`) — verified across all 7 tunnel files.
- **Licence sentence as shown on page:** *"Attribution 4.0: You are free to share (to copy, distribute and transmit) and to remix (to adapt and modify) as long as you credit the author of the sound."*
- **What was measured:** 7 impulse responses (48 kHz, 24-bit stereo WAV, ~4–6 s duration) of a long underground concrete tunnel (`Concrete Tunnel 01` through `07`, including left/right placements). *(The rest of pack `11031` contains studio room and plate IRs.)*
- **Microphone type:** **Could not confirm** (stereo WAV; microphone model is not stated on the sound pages).
- **Room sizes and distances published:** No — tunnel dimensions and source-receiver distances are not published.
- **Number of files and download size:** 7 tunnel `.wav` files, total **~8.89 MB**.

### 15. allistersandwich — Impulse_Response_collection (Freesound)
- **Exact link:** `https://freesound.org/people/allistersandwich/packs/27118/` (notable verified sounds include `niolon_tunnel` `https://freesound.org/people/allistersandwich/sounds/479086/` [266.5 KB] and `large_clearing` `https://freesound.org/people/allistersandwich/sounds/479079/` [208.2 KB])
- **Licence name:** Creative Commons Attribution 4.0 International (`Attribution 4.0`)
- **Licence sentence as shown on page:** *"Attribution 4.0: You are free to share (to copy, distribute and transmit) and to remix (to adapt and modify) as long as you credit the author of the sound."*
- **What was measured:** Balloon-pop impulse responses including a **rocky tunnel (`niolon_tunnel`, 2 m wide × 100 m long)**, a fort cave (`niolon_fort_cave`), under a bridge (`under_bridge`), outdoor valleys (`niolon_valley_1/2`), a brick wall facing a **large forest clearing (`large_clearing`)**, reverberant staircases, and an observatory.
- **Microphone type:** Zoom H2n in Mid-Side mode (confirmed on `niolon_tunnel` and `large_clearing`; **could not confirm** for every other sound in the pack).
- **Room sizes and distances published:** Partial — `niolon_tunnel` states **2 m wide × 100 m long** (balloon popped in middle) and `large_clearing` states **5 m from a brick wall**; other spaces' dimensions/distances **could not confirm**.
- **Number of files and download size:** At least 14 `.wav` files (12 listed on pack page 1 plus `479086` and `479079` on later page); exact total pack file count and total download size **could not confirm** (individual files checked were ~200–300 KB each).

---

## 5. Forests

*(See also **newlocknew** [#11] for CC0 birch-pine forest IRs at 10 m, 30 m, 40 m; **modusmogulus** [#13] for CC0 Tampere small forest `797840`; and **allistersandwich** [#15] for CC BY 4.0 `large_clearing`.)*

### 16. Nox_Sound — IR - Impulse_Response Pack (Freesound)
- **Exact link:** `https://freesound.org/people/Nox_Sound/packs/31372/`
- **Licence name:** Creative Commons 0 (`CC0 1.0 Universal`) — verified across all 10 files in the pack (`558822`–`558824`, `585738`–`585743`, `648945`).
- **Licence sentence as shown on page:** *"Creative Commons 0: You can copy, modify, distribute and perform the sound, even for commercial purposes, all without the need of asking permission to the author."*
- **What was measured:** 10 stereo 96 kHz / 24-bit WAV impulse responses: **Forest at 5 m, 10 m, and 20 m** (`558822`, `558824`, `558823`), **Cathedral at 5 m** (`648945`, 2.6 s duration), Small Church at 5 m (`585739`), Garage Stairs (`585738`), Chamber (`585740`), Living Room at 5 m (`585743`), Bathroom (`585741`), and Toilet (`585742`).
- **Microphone type:** Rode NT4 stereo X/Y condenser (for the Forest IRs); Sony PCM-D100 handheld stereo recorder (for the Cathedral IR). **Could not confirm** mic model on every remaining indoor take.
- **Room sizes and distances published:** Partial — distances (5 m, 10 m, 20 m) are given in filenames/descriptions; room dimensions and forest stand density/species are not published.
- **Number of files and download size:** 10 `.wav` files, total **~5.50 MB**.

### 17. greybrother01 — Winter Forest 01–05 (Freesound)
- **Exact link:** Individual sounds (no pack): `https://freesound.org/people/greybrother01/sounds/463607/` through `https://freesound.org/people/greybrother01/sounds/463611/`
- **Licence name:** Creative Commons 0 (`CC0 1.0 Universal`) — verified across all 5 files.
- **Licence sentence as shown on page:** *"Creative Commons 0: You can copy, modify, distribute and perform the sound, even for commercial purposes, all without the need of asking permission to the author."*
- **What was measured:** 5 measured impulse responses of a winter forest recorded using firecrackers (~4 s duration, 48 kHz, 16-bit stereo WAV).
- **Microphone type:** **Could not confirm** (stereo WAV; microphone model is not stated on the pages).
- **Room sizes and distances published:** Partial — description states distances *"about 20 to 100 ft from the mic"*; exact per-take distances and forest details are not published.
- **Number of files and download size:** 5 `.wav` files, total **~3.63 MB**.

---

## 6. Large Hard Halls Ringing About 2 Seconds (and Other Halls / Auditoria)

*(See also **BRAS** [#3] for `CR3` Chamber Music Hall & `CR4` Auditorium, **Aachen AIR** [#5] for Aula Carolina [570 m², RT60 ≈ 3.0 s], **BUT ReverbDB** [#6] for `L227` stairwell [RT60 ≈ 1.85 s] & `CR2` [1,033 m³, RT60 ≈ 1.59 s], and **Nox_Sound** [#16] for `IR_Cathedral_5m_Stereo.wav`.)*

### 18. 360° BRIR Database for 6DOF — St. Paul's Concert Hall, Huddersfield
- **Exact link:** `https://zenodo.org/records/2641166` (DOI: `10.5281/zenodo.2641166`)
- **Licence name:** Creative Commons Attribution 4.0 International (`cc-by-4.0`)
- **Licence sentence as shown on page:** *"The Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited."* (Description also states: *"This project is licensed under the CC-BY-4.0 License - see the License.txt file for details"*.)
- **What was measured:** Head-rotated 360° binaural room impulse responses (3.6° horizontal resolution), First-Order Ambisonics (A- and B-format), and omnidirectional RIRs across 13 receiver positions in **St. Paul's Concert Hall, University of Huddersfield** — a reverberant stone/hard former-church concert hall ringing at **RT60 ≈ 2.1 s**.
- **Microphone type:** Neumann KU100 dummy head (BRIRs, SOFA & MATLAB), Sennheiser Ambeo VR mic (FOA), and an omnidirectional microphone (**could not confirm** exact omni model from the Zenodo description).
- **Room sizes and distances published:** Yes — room dimensions (16 × 30 × 13 m, ~6,240 m³) and measurement geometry are published in the accompanying AES 146 paper (Bacila & Lee, 2019) and file naming encodes position and distance from stage.
- **Number of files and download size:** 1 archive (`360-BRIR-FOAIR-database.zip`), **6.55 GB** (6,554.95 MB). **Could not confirm** exact inner file count without downloading the archive.

### 19. Huddersfield MAIR Library — St. Paul's Concert Hall
- **Exact link:** `https://github.com/APL-Huddersfield/MAIR-Library-and-Renderer`
- **Licence name:** Creative Commons Attribution 4.0 International (`CC-BY-4.0`)
- **Licence sentence as shown on page:** *"This project is licensed under the CC-BY-4.0 License - see the license.md file for details"* (full CC BY 4.0 legal text in `licence.txt`).
- **What was measured:** Extensive room impulse responses in **St. Paul's Concert Hall, Huddersfield (`RT60 = 2.1 s`)** for 13 stage loudspeaker positions (conventional stage-audience layout) and 8 circular stage positions (360° layout), captured across 5 stereo pairs, 10 main surround arrays, 9 height arrays, 15 4-channel ambience arrays, FOA, and dummy head.
- **Microphone type:** Sennheiser/Neumann microphones in 40+ array configurations, plus a First-Order Ambisonics microphone and a dummy head (detailed in `MAIR Technical Descriptions and User Guide.pdf`).
- **Room sizes and distances published:** Yes — hall dimensions (16 × 30 × 13 m) and exact stage/array geometry are documented in `MAIR Technical Descriptions and User Guide.pdf` and Lee & Millns (AES 143, 2017).
- **Number of files and download size:** 1,854 files total in repo (**1,837 `.wav` files**, 959.08 MB), total repository blob size **974.05 MB** (GitHub repo size metric 1.54 GB including git history).

### 20. TH Köln — WDR Broadcast Studios (Klaus-von-Bismarck-Saal)
- **Exact link:** `https://zenodo.org/records/3930833` (DOI: `10.5281/zenodo.3930833`)
- **Licence name:** Creative Commons Attribution 4.0 International (`cc-by-4.0`)
- **Licence sentence as shown on page:** *"The Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited."*
- **What was measured:** Binaural (1° horizontal resolution, 360 directions) and spherical microphone array (rigid- and open-sphere Lebedev grids) impulse responses in SOFA format across four WDR Cologne spaces: **Large Broadcast Studio (`LBS` — Klaus-von-Bismarck-Saal, orchestral concert hall, ~6,500 m³, mid-frequency RT60 ≈ 1.7–1.8 s)**, **Small Broadcast Studio (`SBS` — Kleiner Sendesaal, ~1,250 m³, RT60 ≈ 0.9 s)**, Control Room 1 (`CR1`), and Control Room 7 (`CR7`).
- **Microphone type:** Neumann KU100 dummy head (BRIRs), VariSphear spherical microphone array (DRIRs), and stereo microphones.
- **Room sizes and distances published:** Yes — room volumes, layouts, and source-receiver distances are published in the linked Tonmeistertagung 2012 conference papers (Stade, Bernschütz & Rühl, 2012) and `name_coding_chart.pdf` (part of the record).
- **Number of files and download size:** 99 files (individual `.sofa` files downloadable separately; e.g., each `LBS` KU100 BRIR is ~330 MB), total **25.50 GB** (25,504.16 MB).

### 21. The Sound of the Violin's Home — Arvedi Auditorium, Cremona
- **Exact link:** `https://zenodo.org/records/20098848` (DOI: `10.5281/zenodo.20098848`)
- **Licence name:** Creative Commons Attribution 4.0 International (`cc-by-4.0`)
- **Licence sentence as shown on page:** *"The Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited."*
- **What was measured:** Measured spatial RIRs in the **Arvedi Auditorium** (Museo del Violino, Cremona, Italy — a modern ~5,300 m³ vineyard concert hall for string instruments) across 65 audience receiver locations × 5 stage sources (1 omnidirectional reference at stage centre + 4 directional loudspeakers at string-quartet positions) = 325 source-receiver pairs (8-channel, 48 kHz). Includes acoustic characterization (RT and DRR). **Could not confirm** the exact measured mid-frequency RT60 value from the Zenodo description alone.
- **Microphone type:** 8-capsule spherical microphone arrays (**could not confirm** exact array model from the Zenodo description).
- **Room sizes and distances published:** Yes — the Zenodo description explicitly states *"the corresponding measurement geometry"* is included alongside the RIRs; hall volume (~5,300 m³) is published in architectural/acoustic literature.
- **Number of files and download size:** 1 archive (`arvedi_auditorium_dataset.zip`), **903.98 MB** (325 multichannel combinations inside).

### 22. TH Köln — High-Resolution Spatial Room Impulse Response Database
- **Exact link:** `https://zenodo.org/records/5031335` (DOI: `10.5281/zenodo.5031335`)
- **Licence name:** Creative Commons Attribution 4.0 International (`cc-by-4.0`)
- **Licence sentence as shown on page:** *"The Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited."*
- **What was measured:** High-resolution SRIRs, BRIRs, and omnidirectional RIRs in three rooms at TH Köln, each with 2 receiver positions × 3 loudspeaker positions: **Audimax** (large concrete/metal-ceiling lecture hall, 2,560 m³, 343 m², RT60 ≈ 1.02 s), Classroom, and Audiolab. *(Shorter than 2 s, included because Audimax is a large hard-walled hall with complete floor plans, omni WAVs, and KU100 BRIRs downloadable individually.)*
- **Microphone type:** VariSphear spherical microphone array (2,702-point Lebedev grid, SOFA), Neumann KU100 dummy head (360-point horizontal ring, SOFA), and Earthworks M30 omnidirectional microphone (WAV).
- **Room sizes and distances published:** Yes — `Audimax_floorplan.pdf` and companion floor plans with all source/receiver positions are included directly in the Zenodo files, and exact volume/area are published in Lübeck et al.
- **Number of files and download size:** 58 individual files totaling **24.35 GB** (24,345.37 MB); individual omni WAVs are ~0.2–0.3 MB each and individual Audimax KU100 BRIRs are ~344 MB each.

### 23. BBC Maida Vale Impulse Response Dataset
- **Exact link:** `https://zenodo.org/records/10020866` (DOI: `10.5281/zenodo.10020866`, v2.01)
- **Licence name:** Creative Commons Attribution 3.0 Unported (`cc-by-3.0`)
- **Licence sentence as shown on page:** Zenodo's metadata displays the licence title *"Creative Commons Attribution 3.0 Unported"* linking to `https://creativecommons.org/licenses/by/3.0/legalcode` (Zenodo leaves the short description blurb blank for `cc-by-3.0`).
- **What was measured:** Spatial IRs measured in BBC Maida Vale Studios **MV4** (moderately large live room with balcony and booth) and **MV5** (smaller wood-panelled live room), with 4 source orientations (N, E, S, W) for first-order directivity synthesis, 3DOF/6DOF 3rd-order HOA, KEMAR binaural references, and ISO-3382 measurements. *(Note: RT60 is shorter than 2 s — tuned for pop/rock studio recording — **could not confirm** exact numeric RT60/volumes without opening `MV4 Readme.pdf` / `MV5 Readme.pdf`.)*
- **Microphone type:** mh acoustics Eigenmike em32 (3rd-order HOA), KEMAR dummy head, and ISO-3382 measurement microphone.
- **Room sizes and distances published:** Yes — room README PDFs (`MV4 Readme.pdf`, `MV5 Readme.pdf`) and Kearney et al. (*Acoustics* 2022, 4(3), 783–799) document room layouts and measurement positions.
- **Number of files and download size:** 5 files (`MV4.zip` 3.39 GB, `MV5.zip` 542.58 MB, plus 3 PDFs), total **3.93 GB** (3,930.79 MB).

### 24. Niels Bohr Institute — Auditorium A
- **Exact link:** `https://zenodo.org/records/14212820` (DOI: `10.5281/zenodo.14212820`)
- **Licence name:** Creative Commons Attribution 4.0 International (`cc-by-4.0`)
- **Licence sentence as shown on page:** *"The Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited."*
- **What was measured:** Exponential sine-sweep RIRs (20 Hz–20 kHz) in the historic tiered Auditorium A at the Niels Bohr Institute, Copenhagen (~126 m³, full octave-band $T_{30}$ published on the page: 0.74 s at 63 Hz, 0.80 s at 500 Hz, 0.88 s at 1 kHz, 1.05 s at 4 kHz, 0.58 s at 16 kHz).
- **Microphone type:** mh acoustics Eigenmike em32 (32-ch spherical array, HDF5 & SOFA) plus a single microphone positioned along a line by a UR5 robotic arm (**could not confirm** exact line-mic model without opening `Readme_NBI_em32_Line.pdf`).
- **Room sizes and distances published:** Partial — approximate volume (126 m³) and full octave-band $T_{30}$ are on the Zenodo page, and receiver coordinates are in the HDF5/SOFA files; exact wall dimensions **could not confirm** without opening the README PDF.
- **Number of files and download size:** 4 files (`rir_NBI_em32.h5` 545.93 MB, `rir_NBI_line.h5` 447.18 MB, `rir_NBI_em32.sofa` 429.05 MB, `Readme_NBI_em32_Line.pdf` 0.34 MB), total **1.42 GB** (1,422.49 MB).

### 25. University of Rochester Room Impulse Response Dataset
- **Exact link:** `https://rochester.figshare.com/articles/dataset/University_of_Rochester_room_impulse_response_dataset/26801089` (DOI: `10.60593/ur.d.26801089.v3`)
- **Licence name:** Creative Commons Attribution 4.0 International (`CC BY 4.0`)
- **Licence sentence as shown on page:** Figshare displays the licence label *"CC BY 4.0"* linking to `https://creativecommons.org/licenses/by/4.0/` (no extended prose sentence is rendered in the static HTML).
- **What was measured:** 48 kHz, 32-bit mono WAV RIRs recorded across **14 different university rooms** spanning a wide range of RT60, clarity, and EDT values, with per-room acoustic plots. **Could not confirm** the exact list of 14 room types and which exceed ~2 s without opening `RoomSummary.pdf`.
- **Microphone type:** Single measurement microphone (calibration file `8104597.txt` and `MicCalibrationCurve.jpg` included; **could not confirm** exact brand/model from the Figshare metadata alone; source was a Mackie SRT215 loudspeaker).
- **Room sizes and distances published:** Partial — each room subfolder includes a *"general layout of each room"*; **could not confirm** whether exact source-receiver distances or precise metre dimensions are tabulated for all 14 rooms.
- **Number of files and download size:** 9 files on Figshare (`RoomImpuleResponseDataset.zip` 92.79 MB, `MackieSRT215Manual.pdf` 5.60 MB, `RoomSummary.pdf` 215 KB, plus calibration/plot files), total **99.25 MB**.

---

## Excluded and Unverifiable Candidates

Checked directly and **excluded** under the licence, availability, or measured-data rules:

### Added 31 December 2026
- **UPV_RIR_DB, Valencia (`https://zenodo.org/records/19051416`):** CC BY 4.0 on the record. Three rooms with sizes and every place, 18,976 echoes, 2.3 GB; plain microphones in dense groups, a KU 100 head and real people's ears along paths. Two rooms used (UNSCORED.md); the third, 4P13, is kept back.
- **SoundCam (`https://purl.stanford.edu/xq364hd5023`):** echoes with people standing in the room, the one set that could check what a person in the way takes off a sound (2.68). Not fetched: the cloud machines can't reach it, and its licence hasn't been read.

- **Looked for again and not found:** real echoes between two rooms with the door open and then shut, and steps recorded in the room beneath a walker together with the room they are in, under a licence for commercial use. The Office in Ilmenau (22702503) reads `CC BY-NC-SA 4.0` on its own page, though a stored copy of that page said CC BY: read the live page each time. A dense grid of 63,648 places a loudspeaker (`https://zenodo.org/records/17051811`, not checked further) says nothing of the room.

### Could Not Open / Verify
- **OpenAIR Library (`https://www.openairlib.net/` / `https://www.openair.hosted.york.ac.uk/`)** — Both HTTPS endpoints returned HTTP 502 due to an expired TLS certificate (`x509: certificate has expired` for `cpanel.openair.hosted.york.ac.uk`), and HTTP redirects to HTTPS. The York Pure record (`https://doi.org/10.15124/d0483441-24cb-4f34-9e48-8e651781cad3`) returned a JavaScript/cookie challenge (`Just a moment...`). Because OpenAIR assigns licences per space (a mix of CC BY and CC BY-NC), individual OpenAIR spaces (such as *Innocent Railway Tunnel*, *Alcuin College Courtyard*, *Koli National Park*, *Wheldrake Wood*, *R1 Nuclear Reactor Hall*, *York Minster*) could not be verified from their canonical pages and are therefore not listed above.

### Excluded — Non-Commercial (`NC`), Commercial-by-Contact, or Unclear Licence
- **TU Ilmenau — A Robot's Journey Through Coupled Rooms (`https://zenodo.org/records/13987509`) & The Office (`https://zenodo.org/records/22702503`):** `CC BY-NC-SA 4.0`. The first version of the Robot's Journey (`https://zenodo.org/records/10708306`) is marked `CC BY 4.0`, and has a 40 m corridor with two 90 degree turns measured every 25 cm. Left out on purpose, and not downloaded: its authors moved the next version to a non-commercial licence, so using the old one would go against what they seem to want.
- **MusicSphere — St. Jakobus Church Ilmenau Parts 1 & 2 (`https://zenodo.org/records/19496982`, `19497219`):** `CC BY-NC-SA 4.0`.
- **MYRiAD (`https://zenodo.org/records/7389996`):** `CC BY-NC-SA 4.0` on Zenodo (despite secondary web summaries claiming CC0).
- **REVERBDATA (`https://reverbdata.ipl.pt/`):** Site footer states `CC BY-NC-SA 4.0`.
- **SAT Montreal — Maison Symphonique & Former Planetarium:** `CC BY-NC-SA 4.0`.
- **QMUL C4DM — Great Hall & Octagon:** `CC BY-NC-SA`.
- **TAU-SRIR DB (`https://zenodo.org/records/6408611`):** Custom non-commercial research licence.
- **TUT Tietotalo Ambisonic IR (`https://zenodo.org/records/1443539`):** `other-nc`.
- **RAVes (`https://zenodo.org/records/19809790`):** `CC BY-NC-SA 4.0`.
- **Underground station environment (`https://zenodo.org/records/6025631`):** `CC BY-NC 4.0`.
- **Goethehäuschen Ilmenau (`https://zenodo.org/records/15013522`):** `CC BY-NC-SA 4.0`.
- **Pori Promenadikeskus Concert Hall (TKK/Aalto):** Non-commercial research use only.
- **EchoThief (`http://www.echothief.com/`):** States *"Copyright 2013-2026 Dr. Chris Warren cwarren@sdsu.edu. For commercial licensing, please contact innovation@sdsu.edu."*
- **MIT Acoustical Reverberation Scene Statistics Survey (`https://mcdermottlab.mit.edu/Reverb/IR_Survey.html`):** No licence stated on the canonical MIT page (third-party HuggingFace mirrors claim CC BY 4.0, which could not be confirmed from the original source).
- **Oldenburg HRIR/BRIR Database (`http://medi.uni-oldenburg.de/hrir/` — includes courtyard):** No explicit dataset licence found on the canonical database page (`download.html` returned HTTP 404); only the 2009 EURASIP paper is CC BY.
- **Freesound `lwdickens` winter forest (`269381`):** `CC BY-NC 4.0`.
- **Freesound `newlocknew` subset (`748143` Forest 70–80 m, `735933` Bridge Arch, `741441` Next Room, `711236` Orthodox Church):** `CC BY-NC 4.0`.

### Excluded — Simulated or Digitally Modelled (Not Measured)
- **Extended Room Transition Dataset — ERTD (`https://zenodo.org/records/12169116`):** FDTD simulations extending McKenzie RTD.
- **Diffractroom (`zenodo.org`):** FDTD simulations on floor plans.
- **Simulated RIRs in Three Coupled Rooms (`https://zenodo.org/records/13338346`):** Treble simulations.
- **PhD Thesis Data (`https://zenodo.org/records/3923081`) & Singing in Virtual Spaces (`https://zenodo.org/records/25213820`):** Simulated BRIRs/RIRs.
- **Freesound `Tim_Verberne` pack `30310` (`IR_ST_Courtyard_02`, `IR_ST_Street_03`, `IR_ST_Tunnel_02`):** Explicitly described on Freesound as *"A digitally modelled impulse response of a location."*
- **OpenSLR SLR28 (`https://www.openslr.org/28/`):** Listed as Apache 2.0 on OpenSLR, but mixes simulated RIRs with repackaged third-party corpora (RWCP, REVERB Challenge, AIR) whose individual upstream licences were not all independently cleared here (AIR itself is listed directly under MIT in #5).

## Wide, low open places

An agent looked for a real road, yard or square about 30 m across with walls about 9 m high. Nothing fits closely. No open recordings with sizes were found, and the well-known papers on wide streets are behind paywalls.

- **Palace of Charles V, Granada.** Round court, 30 m across, open part 13.7 m high on average, two storeys of galleries. T30 2.25 s at 500 Hz and 2.24 s at 1 kHz (Almagro-Pastor et al. 2022, Acoustics 4, 800, CC BY 4.0). Best of what was found; check-round.py uses it.
- **Ronda bullring.** Ring 60 m across. T30 1.99 s at 500 Hz and 1.96 s at 1 kHz (Buildings 2024, 14, 298, table 3). The wall height is not published.
- **Shenyang palace courtyards.** 105 by 25 m with 2.7 m walls, 115 by 21 m with 3.8 m walls, 69 by 68 m with 2.5 m walls. Early decay about .8 to 1.2 s at 500 Hz and 1 kHz, with a wide spread (Applied Sciences 2020, 10, 1279, figure 4, by eye). Taller halls stand round them, so the walls alone don't describe them.
- **Korean flats, zone Z2-3.** Two short blocks 12 m high, about 17 m apart on the paper's plan, open at both ends. Decay about .96, 1.07, .92 and .79 s at 500 Hz to 4 kHz (Yang, Kang and Kim 2017, figure 8, by eye). Not wide and low.

Only the numbers above were checked against the papers. **The agent's report can't be trusted without the paper:** its table of levels for the Granada court has nothing in common with the printed one, some of its other rows aren't in the paper at all, and it quoted captions that don't exist. Check every number an agent copies.
