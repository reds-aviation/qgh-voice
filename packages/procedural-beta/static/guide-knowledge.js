/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

// Shared release knowledge: the common guide, Saarthi and screen tours. Maintain with each UI change.
(function(root){ const knowledge = {
  "revision": "1.0.16",
  "learning": "I am also learning. If I’m unable to answer, please refer to the training guide.",
  "examples": {
    "paired-controller-voice": "With aircraft 101 in a running exercise, hold to talk and say One zero one, turn right heading two six zero. Release and check the outcome.",
    "connections": "For two desks in the same room on separate laptops, select Online room on both, connect both to the internet and share the instructor’s PIN. You can speak across the room. Google Meet is optional.",
    "session": "If the instructor sees your name but Start is still unavailable, check the two desks in order. The instructor admits your request. Once your controller desk opens, you select Ready. The instructor can then start.",
    "guided-tour": "In setup, open Guided tour and choose Next once. The outline points to a control. Escape closes the tour so you can use that control yourself.",
    "individual-distance": "For example, request a distance and note the reply. Transmit again for D/F. To obtain a fresh distance, ask for distance again.",
    "turn": "To practise stopping a turn, select the aircraft and choose Right now. When you want it to roll out, press and release the middle mouse button without dragging. The selected aircraft stops turning at its current heading.",
    "instructor-turn": "To practise a specified turn, select the aircraft, enter 260 in Heading °M, then choose Turn right. To roll out early, select Stop turn.",
    "saved-exercises": "For a second class, import the starting setup and create or load the exercise from that record. The new class starts with the original traffic. In Procedural, use a current-progress file when you need the first class’s elapsed time and records.",
    "saved-airspaces": "To give another instructor your chart, save the airspace, select its saved name and choose Download file. On the other device, import the airspace file and choose Load to apply it.",
    "custom-polygons": "For a practice route, place two points in order, choose Finish route, add its name and direction, then choose Save route. For a practice area, place at least three points and choose Close boundary before saving.",
    "help-limits": "On either desk, ask “What next?” during setup. If the suggested control is visible, Show me takes you to it. You decide when to use it."
  },
  "saveHelp": {
    "procedural": {
      "Starting setup": {"entry":"saved-exercises","controls":["template-save","prepare-save-load","traffic-setup"],"text":"Before the first Run or +1 minute, open Prepare airspace → Save or load. Choose Complete exercise (aircraft + chart), enter an exercise name and select Save exercise. After termination, Review → Download exercise setup gives you the captured starting setup."},
      "Current progress": {"entry":"saved-exercises","controls":["export","tab-debrief"],"text":"Open Review → Current progress file (includes records) and download the progress file. Restoring it later reopens the attempt paused, with its elapsed time and records."},
      "Airspace only": {"entry":"saved-airspaces","controls":["airspace-save","prepare-save-load","traffic-setup"],"text":"Open Prepare airspace → Save or load. Choose Airspace only (chart), name it and select Save airspace. Download file gives you a copy to use on another device."}
    },
    "qgh-instructor": {
      "Starting setup": {"entry":"saved-exercises","controls":["saveExercisePreset","qghSavedExercises"],"text":"In starting traffic, expand Saved exercises. Select Current setup · new exercise, enter a name, then choose Save. The saved setup is available on this device."},
      "Download setup after review": {"entry":"saved-exercises","controls":["downloadReviewSetup"],"text":"After terminating the exercise, open Review and select Download exercise setup. To use the original aircraft and airspace again, import the file under Saved exercises, then create the session."}
    }
  },
  "flow": [
    {
      "title": "QGH",
      "href": "qgh.html",
      "text": "Single or Tactical practice. Set up, control the aircraft, then review the track."
    },
    {
      "title": "Instructor",
      "href": "instructor-led/",
      "text": "Shared QGH, SRE/vectoring or SRA. Prepare traffic, admit the controller, then conduct the exercise."
    },
    {
      "title": "Procedural",
      "href": "procedural-beta/",
      "text": "Aerodrome, Approach or Area control. Set traffic, prepare the chart, run and debrief."
    }
  ],
  "entries": [
    {
      "id": "home-radar-motion",
      "title": "Pause the homepage radar animation",
      "topics": ["suite"],
      "anchor": "start",
      "controls": ["heroMotionToggle"],
      "match": "\\b(?:home(?:page)? radar|radar animation|banner animation|animated banner)\\b",
      "text": "The homepage aircraft and radar sweep move automatically. Select Pause radar animation to hold the illustration, then select Resume radar animation. With reduced motion enabled on your device, the homepage displays the still illustration.",
      "questions": ["How do I pause the homepage radar animation?"]
    },
    {
      "id": "setup-loading",
      "title": "Opening exercise setup",
      "topics": [
        "suite",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [],
      "anchor": "start",
      "priority": true,
      "match": "\\b(?:surya\\s*kiran|loading (?:page|screen|exercise setup)|setup (?:is )?loading)\\b",
      "text": "The Surya Kiran formation appears while the simulator prepares exercise setup. The form opens automatically as soon as it is ready.",
      "questions": [
        "Why is setup loading?",
        "What is the Surya Kiran screen?",
        "Do I need to click the loading screen?"
      ]
    },
    {
      "id": "install-web-app",
      "title": "Install the web app",
      "topics": ["suite", "qgh", "qgh-individual", "qgh-instructor", "sra", "procedural"],
      "controls": ["installWebApp"],
      "anchor": "answer-install-web-app",
      "priority": true,
      "match": "\\b(?:install(?:ing)? (?:ats sim box|(?:the |this |a )?(?:web app|app|website|simulator))|add to home screen|where (?:is|s) (?:the )?install(?:ation)? (?:button|option)|public (?:app |simulator )?(?:address|link)|old github (?:pages )?(?:app|install(?:ation)?|bookmark|link))\\b",
      "text": "Open https://voice-qgh-reds.netlify.app/ and select Install app beside the creator credit at the bottom of Home. Confirm in the browser prompt to add the app. If the button says Install help, follow the steps for your browser. On iPhone or iPad, open the home page in Safari, tap Share, then choose Add to Home Screen. Enable Open as Web App if shown, then tap Add. If your old GitHub installation still opens a saved setup, download the setup there and import it on Netlify. Browser storage is separate for each site. For local training without internet, open Training Guide and choose Offline setup.",
      "intro": "Open voice-qgh-reds.netlify.app, select Install app on Home and confirm in your browser.",
      "questions": [
        "Where is the install button?",
        "How do I install ATS SIM BOX?",
        "How do I add this to my iPhone Home Screen?",
        "Which public app link should I send?",
        "How do I replace my old GitHub installation?"
      ]
    },
    {
      "id": "offline-exercise-preparation",
      "title": "Prepare exercises for offline use",
      "topics": ["suite", "qgh", "qgh-individual", "qgh-instructor", "sra", "procedural"],
      "anchor": "offline-preparation",
      "controls": ["offline-prepare-core", "offline-prepare-voice"],
      "match": "\\b(?:offline (?:setup|preparation|training|exercises|download)|prepare (?:for )?offline(?: use)?|prepare exercises|(?:download|save) (?:the )?voice|(?:run|practice|train|use (?:it|the simulator)) without internet)\\b",
      "text": "While online, open Training Guide and choose Offline setup. Select Prepare exercises and wait until the exercise groups say Ready on this device. Select Download voice if you also want offline speech recognition. For a local paired exercise, keep both positions on the same PC, browser profile and site address, in separate windows. Online rooms still need internet.",
      "intro": "Open Training Guide → Offline setup, then select Prepare exercises while connected.",
      "questions": ["How do I prepare the exercises for offline use?", "Where did Prepare for offline use move?", "Where do I download the offline voice model?"]
    },
    {
      "id": "published-traffic-scenarios",
      "title": "Practise the Pune and Bagdogra mixed-traffic exercises",
      "topics": ["suite", "procedural"],
      "controls": ["training-scenario-select"],
      "anchor": "published-traffic-exercises",
      "priority": true,
      "match": "\\b(?:bagdogra|pune|vap[o0]|vebd|published (?:training |traffic )?scenarios?|mixed.traffic (?:exercise|scenario))\\b",
      "text": "In Procedural starting traffic, expand Start from a training scenario. Choose one of five Pune exercises or five Bagdogra exercises and select Prepare this exercise. Review the roster and choose Create exercise to load the published chart and start paused. Each roster starts with ten aircraft: four in the circuit, two in separate sectors about 30 NM from the ARP, two en route and two returning on a separate ATS route. The pilot exercise roster is capped at 12. Pune uses W28 and W134. Bagdogra uses W105 and Q18 for overflights and W137 for recovery. Bagdogra en-route tracks cross VER 82 laterally above its published ceiling. The poses, callsigns, circuit and sector sorties are fictional training examples.",
      "intro": "Choose a Pune or Bagdogra exercise under Start from a training scenario, then select Prepare this exercise. The ten-aircraft roster includes circuit, sector, en-route and returning traffic.",
      "pointers": ["On the instructor scope, a rotor bar marks helicopters, broad wings mark transports, and a delta wing marks fighters.", "Select the callsign to confirm its type and see the active selection ring."],
      "questions": ["Where are the Pune and Bagdogra exercises?", "What traffic is in the published mixed-traffic scenario?", "Which ATS routes does the Bagdogra exercise use?", "What do the helicopter, transport and fighter symbols mean on the instructor scope?"]
    },
    {
      "id": "app-logo",
      "title": "ATS SIM BOX logo",
      "topics": [
        "suite",
        "qgh-individual",
        "qgh-instructor",
        "procedural",
        "sra"
      ],
      "controls": [],
      "anchor": "help",
      "priority": true,
      "match": "\\b(?:logo|brand badge|simulator badge|roundel|icons?|review app update|updat.*installed app)\\b",
      "text": "The headers use the Indian Air Force roundel. The installed ATS SIM BOX icon shows a white aircraft and runway within a blue radar ring, with the IAF roundel as the radar return. The home page plays one sweep when it opens and uses the still mark if reduced motion is enabled. An app installed from the website can keep its previous Android or Windows icon until the browser detects and applies the new icon. Finish the current exercise, open the installed app while online, choose Update app if offered, then close and reopen it. In newer Chrome versions, open the app's three-dot menu and choose Review app update if shown, then accept the new ATS SIM BOX logo. This browser approval is separate from the simulator's Update app action. Android update checks and the device launcher can take longer; the simulator cannot promise an immediate icon refresh. This update does not erase saved exercises. Older browsers may require separate installation help if they cannot apply icon changes.",
      "questions": [
        "What does the new ATS SIM BOX logo represent?",
        "Why does the app icon look different?",
        "Where does the app logo appear?",
        "Where is the simulator badge shown?",
        "Why is the logo inside the app different from the installed icon?",
        "Why is the Android app icon still old?",
        "Why did the Windows app logo not change?",
        "How do I update the icon of the app installed from the website?",
        "Where is Review app update?",
        "Does updating the logo delete my saved exercises?"
      ]
    },
    {
      "id": "copyright-licence",
      "title": "Copyright, licence and source code",
      "topics": [
        "suite",
        "qgh-individual",
        "qgh-instructor",
        "procedural",
        "sra"
      ],
      "controls": [],
      "anchor": "licence",
      "priority": true,
      "match": "\\b(?:copyright|licen[cs]e|cpal|attribution|source code|original developer)\\b",
      "text": "Copyright © 2026 Balaram Reddy. Starting with version 1.0.7, the original application code and original project changes use CPAL 1.0. It requires the specified visible copyright attribution and covered source availability, including for external deployment. The page footer shows only the copyright line; licence and source links are in this guide's Licence and source section. Versions up to and including 1.0.6 retain their existing MIT permissions. Third-party libraries, fonts, runtimes, models and data retain their own terms. This notice is not a claim of copyright registration.",
      "questions": [
        "Who owns ATS SIM BOX?",
        "What licence does the simulator use?",
        "Where is the source code?",
        "Is a licence link required in the footer?",
        "Can I remove the copyright credit?"
      ]
    },
    {
      "id": "youtube-tutorial",
      "title": "Watch the narrated ATS SIM BOX tutorial",
      "topics": [
        "suite",
        "qgh-individual",
        "qgh-instructor",
        "procedural",
        "sra"
      ],
      "controls": [
        "suiteTutorialLaunch",
        "suiteTutorialChapter",
        "suiteTutorialStop"
      ],
      "anchor": "tutorial",
      "priority": true,
      "match": "\\b(?:(?:video|tutorial|gyani|guided (?:tour|training)).*updat|tutorial|youtube|narrated.*(?:course|video)|watch.*(?:lesson|video)|video.*chapter)\\b",
      "text": "The YouTube tutorial is a fixed recording and does not update automatically when the app changes. Recent updates mean some screens, button positions and setup steps may differ; no percentage of differences has been measured. The written Training guide, Saarthi answers and guided screen tour share the maintained current release knowledge. In the Training Guide, Offline setup can save exercises and charts, including instructor-led. Download voice separately or use the Training Guide to save individual clips. A notice below the video identifies changed workflows: Meet is optional, Prepare airspace uses the unified editor and fresh input pages hide Logout. A revised video is planned after the simulator changes are finalised, possibly for Version 2. Training Guide → Video tutorial opens the recorded course. Load tutorial, then press Play; there is no autoplay. Jump to chapter selects a measured start. Use captions and full-screen, or Watch on YouTube. Stop video or leave the page to unload the player. YouTube needs internet and cannot be saved by Make available offline; the written guide and individually saved local clips remain available. Local clips also retain their recorded appearance unless a new clip is recorded. The course distinguishes recorded actions from source-described controls.",
      "questions": [
        "Where is the full tutorial?",
        "Can I watch the tutorial inside the web app?",
        "How do I jump to a video chapter?",
        "Does the YouTube tutorial work offline?",
        "Does the YouTube video update when the app changes?",
        "Are Saarthi and guided tours updated with this app?",
        "What percentage of the video differs from the simulator?",
        "Will the tutorial video be updated for Version 2?"
      ],
      "pointers": [
        "The YouTube tutorial is a fixed recording and does not update automatically.",
        "Current controls and screens may differ; use this written Training guide for the current release.",
        "A revised video is planned after the next stable set of changes, possibly Version 2.",
        "YouTube needs internet and cannot be saved by Make available offline."
      ]
    },
    {
      "id": "lfa-image-alignment",
      "title": "Prepare airspace with the current editor",
      "topics": [
        "procedural"
      ],
      "controls": [
        "prepare-published",
        "prepare-custom",
        "airspace-feature-choices"
      ],
      "anchor": "airspace",
      "priority": true,
      "match": "\\b(?:align|calibrat|embed|upload.*(?:image|map|layout)|reference point|point c\\b)\\w*\\b",
      "text": "The old LFA image guided-alignment group is no longer shown in Prepare airspace. Use Published airspace, Draw on chart or Enter coordinates. Draw LFA, prohibited, restricted, danger and control-zone boundaries separately; ATS routes remain open lines with a name, direction and flight-level limits. Existing saved airspace may retain an aligned image; loading it preserves that image. Save and Download keep reusable airspace for later use.",
      "questions": [
        "How do I align my LFA image?",
        "Why does point C fail?",
        "Can I upload a simple layout image?"
      ]
    },
    {
      "id": "arp-upload",
      "title": "Place an ARP dot or enter geographic coordinates",
      "topics": [
        "procedural"
      ],
      "controls": [
        "custom-arp-form",
        "drawn-arp-preview",
        "drawn-arp-scope"
      ],
      "anchor": "airspace",
      "priority": true,
      "match": "\\b(?:arp|aerodrome reference point|upload coordinates|origin coordinates)\\b",
      "text": "Prepare airspace offers Published airspace, Draw on chart and Enter coordinates. In Draw on chart, select Place ARP on preview or Place ARP on radar scope, then click or tap the airfield centre. No latitude or longitude is needed. The ARP dot centres range rings and provides the custom D/F/navigation reference in local NM. A runway is a separate strip beside that reference. For geographic entry, save the ARP in WGS-84 latitude/longitude, using decimal degrees or DMS, before entering geographic routes or areas. Replacing an ARP requires confirmation, clears unsaved feature points and the previous geographic reference or aligned image, and keeps saved traffic and chart geometry in their local positions. It does not reproject existing geometry. New published loads use ARP for simulated NAV/D/F, with sourced navigation-station coordinates retained in the briefing as reference. A mouse-placed ARP does not assign real-world geographic coordinates. Enter coordinates is a separate method; saving a geographic ARP aligns the ARP / D/F station at local 0, 0 after confirmation. Saved traffic and chart geometry keep their existing local positions. The old ARP upload template is no longer a separate tool; enter coordinates directly or load an airspace JSON file.",
      "questions": [
        "How do I upload ARP coordinates?",
        "Can I type latitude and longitude?",
        "Where is the ARP template?",
        "Can I place the ARP with my mouse without coordinates?",
        "What happens when I save geographic ARP coordinates after placing a dot?"
      ]
    },
    {
      "id": "saved-airspaces",
      "title": "Save reusable airspace without traffic",
      "topics": [
        "suite",
        "procedural"
      ],
      "anchor": "airspace",
      "priority": true,
      "match": "\\b(?:saved airspaces?|airspace library|(?:save|load|reuse|export|import|delete|offline|reusable)(?: (?:the|a|an|my|this|current|only|saved))? airspaces?|chart without traffic|airspace storage)\\b",
      "text": "Prepare airspace → Save or load starts with Airspace only (chart). Enter an Airspace name and select Save airspace after applying route/area drafts. The chart on the scope is already applied; Save airspace also keeps an offline reusable device copy. It contains chart settings, routes, reporting fixes, areas, visibility selections and an optional image, excluding aircraft, progress, controller records, PINs and tokens. Download file exports a selected saved airspace as portable JSON; Import airspace file stores it in this browser library, then select that record and Load to apply it. The file actions are visible in the same box. A selected record is replaced only after confirmation. Load changes the chart only and keeps current traffic, targets, elapsed time and records. Load is rejected if it would break an aircraft’s referenced navigation. Pause before applying chart changes and reopen an ended exercise before loading. Complete exercise (aircraft + chart) selects the separate starting-exercise library. A failed storage write is not saved; Download unsaved airspace preserves that failed snapshot. Up to 50 airspaces fit in a device library; portable files must be under 20 MB including the image. Device libraries stay with this site address and browser profile; use downloaded files to move airspace between devices.",
      "questions": [
        "How do I save airspace without traffic?",
        "Can I load saved airspace without changing aircraft?",
        "Where is the airspace library?",
        "Can I export airspace to another browser?",
        "Can I save airspace after running an exercise?",
        "What happens when airspace storage is full?",
        "What happens to drawing edits when I load saved airspace?"
      ],
      "controls": [
        "prepare-airspace-library",
        "prepare-save-load",
        "prepare-save-kind",
        "airspace-remove",
        "airspace-library",
        "airspace-name",
        "airspace-select",
        "airspace-save",
        "airspace-load",
        "airspace-files",
        "airspace-export",
        "airspace-import",
        "airspace-delete",
        "airspace-backup",
        "airspace-library-status"
      ],
      "pointers": [
        "Choose Airspace only to save or download chart configuration without traffic.",
        "Save keeps a reusable copy on this device. Download keeps a portable file.",
        "Import the file later in Prepare airspace. Review the chart before using it."
      ]
    },
    {
      "id": "route-chart-details",
      "title": "Read route levels and directional chart marks",
      "topics": [
        "suite",
        "procedural"
      ],
      "anchor": "airspace",
      "priority": true,
      "match": "\\b(?:route (?:arrows?|levels?|limits?|direction)|odd(?: and)? even|odd levels?|even levels?|unidirectional|bidirectional|one way route|reporting point coordinates|route coordinate labels|published arrow)\\b",
      "text": "ATS routes are open lines through ordered reporting fixes. Their name is shown above their level limits, for example A123 above FL260/FL460. Draw at least two points, choose Finish route, then enter the name, reporting-point names and direction. Unidirectional follows the first-to-last point order; Bidirectional shows arrows both ways. New or renamed route names have at most six letters/numbers, with any numeric group from 1 to 999; unchanged older published names remain editable. Minimum flight level 260 and Maximum flight level 460 save the label FL260/FL460. These limits use the existing nominal FL × 100 ft route storage; they are not a pressure-aware clearance. Finish route keeps an unsaved draft; Save route applies the line and fixes to both desks. Published routes retain their sourced per-leg level text and Odd/Even direction marks. Where published direction is absent, no direction is invented. Dense labels may be omitted; Chart briefing keeps the references. Hiding a route changes visibility, not availability or aircraft clearances.",
      "questions": [
        "How do route arrows work?",
        "What do Odd and Even arrows mean?",
        "Why do route levels vary by leg?",
        "Where are reporting point coordinates?",
        "Does a published arrow make the route one way?",
        "How do I choose a unidirectional route?",
        "Can I make a drawn route bidirectional?",
        "Can I name a route A123?",
        "How do I show FL260/FL460 under a route name?"
      ],
      "controls": [
        "custom-route-form",
        "custom-route-name",
        "custom-route-direction",
        "custom-route-list",
        "route-list",
        "shared-routes",
        "tab-airspace"
      ]
    },
    {
      "id": "public-lfa-samples",
      "title": "Published airspace: choose an aerodrome and visible items",
      "topics": [
        "suite",
        "procedural",
        "qgh-instructor",
        "sra"
      ],
      "controls": [
        "traffic-setup",
        "aerodrome-select",
        "aerodrome-layout-svg",
        "aerodrome-selection",
        "prepare-published"
      ],
      "anchor": "airspace",
      "priority": true,
      "match": "\\b(?:lfa|ats route|airspace|aerodrome|public chart|real route|sample map|prohibited|danger area|restricted area|catalogue|unchecking)\\b",
      "text": "In Procedural, open Prepare airspace → Published airspace and choose an Aerodrome from the original single list. The loadable bases are Hindan, Pune, Jodhpur, Chandigarh, Gwalior, Agra and Bareilly. The 17 verified LFA geometries already belong to these seven bases; they are not additional bases. Unavailable catalogue names are not added to this list. Expand ATS routes or LFA / prohibited / restricted / danger to choose individual items. Clear a tick to hide an item on both scopes; it is still loaded and remains available in Declutter. Select all and Clear selection apply to their own list. Read the overview and source records, then choose Load aerodrome airspace. This loads the full existing base snapshot and keeps traffic, elapsed time and assigned navigation; it pauses the exercise and removes the old chart image. In SRA and vectoring, the separate published-LFA picker and its available layers remain supported. Its nearby selection uses the selected LFA envelope plus 20 NM, retains complete source sections and may have coverage gaps. In compact scope windows, secondary published route annotations are hidden to keep the chart readable; full source and level details remain in Chart briefing or Chart reference & boundaries. P means prohibited, R restricted and D danger; an LFA published as a restricted area retains that category. Curves and arcs retain their sourced definitions or documented sampling; river or border segments without verified geometry remain unavailable. The AIP ENR source page at the v09-2026 address retains AMDT 08-26, effective 3 September 2026. Source dates are separate from verification dates. NOTAM, AUP and UUP activation is not live. Pune has published runway and threshold references in the SRA/vectoring selection; runway in use remains an exercise setting. No missing geometry is inferred. In Procedural, Save and Download preserve chart settings, sourced features and visibility for later use.",
      "questions": [
        "Where are sample LFAs?",
        "Are these real ATS routes?",
        "Can I hide only one ATS route?",
        "Where are prohibited and danger areas?",
        "Does unchecking a route delete it?",
        "Is the published airspace catalogue complete?",
        "How do I select an LFA for an airbase?",
        "Why are only seven aerodromes listed?",
        "Where is the original published airspace list?",
        "Does Pune include runway thresholds?",
        "Can SRA and vectoring load published airspace?"
      ],
      "intro": "Choose an aerodrome, tick the routes and areas to show, then load the airspace.",
      "pointers": [
        "Procedural: open Prepare airspace → Published airspace and select an Aerodrome from the single list.",
        "Expand ATS routes or LFA / prohibited / restricted / danger. Tick individual items to show them; unticked items remain available in Declutter.",
        "Check the overview and source information, then select Load aerodrome airspace. The exercise pauses and your traffic is kept.",
        "SRA / vectoring: choose a published LFA and its available layers in Prepare airspace & radar. Check source dates and gaps; activation is not live.",
        "Save or Download the airspace for reuse. Loading preserves current traffic and exercise time."
      ]
    },
    {
      "id": "reference-boundaries",
      "title": "IB and LoC: separate sourced boundary overlays",
      "topics": [
        "suite",
        "procedural",
        "qgh-instructor",
        "sra"
      ],
      "controls": [
        "prepare-published"
      ],
      "anchor": "airspace",
      "match": "\\b(?:international boundary|border lfa|line of control|ib overlay|loc overlay|government map|survey of india)\\b",
      "intro": "An International Boundary and a Line of Control are different chart features. Only verified, correctly classified source geometry can be drawn.",
      "pointers": [
        "Use the separate boundary visibility control and legend; boundaries are never merged into the LFA or restricted-area polygon.",
        "Available lines use red with a contrasting halo and repeated source-correct labels such as IB or LoC.",
        "Read the source, effective date and verification record before use. Unavailable means no verified usable geometry is bundled.",
        "The downloaded Survey of India national outline is generalized and has no separate IB/LoC segments; it is not used to estimate a border-LFA line."
      ],
      "text": "The boundary overlay accepts verified open geographic line segments with an explicit IB, LoC or other source classification, source authority, coordinate reference system, effective date and verification record. It preserves the supplied vertices and clips only the screen drawing. It does not close lines into polygons, infer border segments from LFAs or trace screenshots. The official Survey of India outline download was checked on 25 October 2026: it is a single country polygon including coastline, generalized at national scale, without separate IB/LoC classifications. It is unsuitable as the requested local boundary layer. No verified detailed IB/LoC geometry is currently bundled, so boundary controls show unavailable. Survey of India sources remain the reference for the follow-up data check. A source citation does not mean the simulator itself is government approved.",
      "questions": [
        "Where is the IB overlay?",
        "Why is the boundary unavailable?",
        "Can IB and LoC be used interchangeably?",
        "Which government map is used?"
      ]
    },
    {
      "id": "paired-controller-voice",
      "title": "Give a spoken clearance",
      "topics": [
        "procedural",
        "qgh-instructor",
        "sra"
      ],
      "controls": [
        "auto-voice-headings",
        "controllerVoiceMode"
      ],
      "anchor": "aircraft",
      "priority": true,
      "match": "\\b(?:automatic (?:pilot|heading)|human pseudo.pilot|controller voice|spoken (?:clearance|heading)|push.to.talk|hold to talk|speech model)\\b",
      "intro": "The instructor chooses who handles spoken calls. In automatic mode, the simulated pilot reads back a supported clearance and the addressed aircraft carries it out.",
      "text": "Choose Automatic pilot in Session. Hold the microphone on the student desk, wait for Listening, say the full callsign and one call, then release. The pilot can turn, stop a turn, change speed or altitude, transmit for D/F, and answer heading or range requests. Available actions depend on the exercise and instruments. Enable local pilot audio to hear the readback. The Windows installer also interprets common English requests on this PC. Use instructor handling for exchanges beyond these supported actions.",
      "questions": [
        "Can I control aircraft by voice from the student desk?",
        "Where do I select automatic pilot or human pseudo-pilot?",
        "How do I talk with the microphone icon and hear the pilot?",
        "Can the student address a different aircraft without the instructor selecting it?"
      ],
      "pointers": [
        "Instructor handles calls by default. Choose Automatic pilot in Session for this exercise.",
        "On the controller desk, find the microphone in the radio panel. In Procedural it also appears on the scope tool rail. Select Set up offline voice, then allow the microphone. Hold the microphone icon to speak.",
        "Hold to talk and wait for Listening. Say “One zero one, turn right heading two six zero”, then release.",
        "For a noisy room, use a headset microphone and hold to talk only for your call. If prompted to repeat, say the full callsign and instruction again. Ask “One zero one, what heading are you flying?” for the actual heading. An unclear or unsupported call leaves aircraft movement unchanged."
      ]
    },
    {
      "id": "appearance",
      "controls": [],
      "anchor": "setup",
      "title": "Choose a colour theme",
      "topics": [
        "suite",
        "procedural",
        "qgh"
      ],
      "match": "\\b(?:dark mode|light mode|colour theme|color theme|tab colours|change theme)\\b",
      "intro": "Open Settings and choose System, Light or Dark.",
      "text": "System follows the device appearance. Light or Dark applies your choice to simulator windows on this site. Settings also lets you choose a microphone for offline recognition and adjust the volume of pilot readbacks.",
      "questions": [
        "How do I switch to dark mode?",
        "How do I change the tab colours?"
      ],
      "pointers": [
        "Select Settings at the top right, beside Training Guide on Home or Help during an exercise.",
        "Select System, Light or Dark. Close Settings to return to your exercise."
      ]
    },
    {
      "id": "instructor-instrument-shelf",
      "title": "Matching instructor and student workspaces",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [
        "quick-heading",
        "homing",
        "pilot-readback",
        "instructorFloatingControls",
        "proceduralFloatingControls"
      ],
      "anchor": "scope",
      "priority": true,
      "match": "\\b(?:where.*(?:homing|pilot message|pilot caption)|homing.*(?:below|moved)|heading.*(?:white|visible|read|dark)|same (?:screen|layout|workspace)|instructor (?:layout|interface|workspace)|scroll ?bar|scroll track|scroll.*(?:aircraft list|tools|legend)|(?:move|drag|reset) (?:the |a )?(?:box|panel|floating|aircraft controls)|floating (?:box|controls|panel))\\b",
      "text": "QGH, SRE/vectoring, SRA and Procedural share the instructor workspace. On desktop, the scope fills the working area. The left floating Aircraft & radio box holds the selected aircraft quick controls, then homing and red pilot captions below. Controls hides or restores this box. Drag an empty part of its title bar, or focus the title bar and use arrow keys; Shift + arrows makes smaller moves. Home or Reset restores its position. Collapse/Expand folds the contents. Exercise drawers, clock, Saarthi, tour and same-screen confirmations also move by their title bars. The QGH opening page uses its normal static navigation header without drawer Close, Move or Reset buttons; those controls return when the exercise is open. Boxes stay within the visible screen. The right tool rail remains in its usual position. More controls opens the Aircraft controls drawer for target heading, speed and level. Session and Aircraft controls sit on the right tool rail. QGH/SRE/SRA Event history opens the running command/event list; Terminate opens the full debrief. Procedural retains its Review tool, with chart or mode tools where applicable. One drawer opens at a time and overlays the scope without resizing it. Close or Escape restores focus to the opening control. Status, clock and Run/Pause stay above; Options expands secondary controls and Start/Run collapses them. The phone arrangement stays unchanged, with controls and instruments below the plot. Swipe aircraft, tool or legend strips sideways, or drag the visible track below an overflowing row; arrow keys move a focused track. Tracks hide when everything fits. Long forms and review lists scroll vertically inside their panels, and the page scrolls to lower controls. Beside an aircraft blip on the canvas, including its hover details, heading is shown as three digits followed by H, for example 030 H. Procedural retains a true reference; QGH/SRE/SRA retains a magnetic reference. H means heading; QDM/QTE bearings keep their own references. Opening QGH setup forms use larger labels and field values with dark text on light fields. Active aircraft-control panels use light text on dark backgrounds. Unavailable flight buttons are grey while waiting for the controller; admit the controller and wait for Ready before Start becomes available. Panel titles are drag surfaces: avoid buttons, links and fields when dragging. × closes a panel, the minus symbol collapses it where offered, and the circular-arrow symbol resets position. These controls retain accessible labels and keyboard operation. The compact live header identifies instructor role, mode, exercise time and actual session state. The startup explanation is inside Session, reachable with Startup steps. The selected aircraft summary stays above its quick controls; minimizing the panel retains selection and field values. Homing keeps the actual transmission/source status visible beneath its numerical readout. Help includes one seven-step instructor flow with the optional airspace and connection differences explained. Individual QGH readouts and voice settings use larger labels; unavailable offline voice still requires its existing one-time setup, while manual controls remain available. Instructor-led QGH, SRE/vectoring and SRA students now use the same scope shell: local Options above, the mode instrument central, Homing & radio in a movable/collapsible left panel, and Session/Tools/Help on the right. Hiding the radio box is reversible from Tools. Session/Ready drawers close with × or Escape. On SRA and vectoring, choose a Cooperative return to inspect the same sampled detail by keyboard. Escape closes the detail. The student receives only the permitted bearings or sampled radar observations and has no aircraft-command, Start or Pause authority.",
      "questions": [
        "Where is the homing display?",
        "Where are pilot messages now?",
        "The heading is white and not visible",
        "Do QGH and Procedural use the same instructor layout?",
        "How do I close the instructor drawer?",
        "Where is the phone scroll bar?",
        "How do I scroll the aircraft list on a phone?",
        "How do I hide the instructor control strip?",
        "Why does opening a drawer not shrink the scope?",
        "Can I drag the aircraft and radio box?",
        "How do I drag a floating panel by its title?",
        "How do I reset a moved box?",
        "Why are there no Move buttons in the opening navigation?",
        "Why are flight controls grey before Start?",
        "Where is Event history?",
        "Does minimizing the panel reset my aircraft?"
      ],
      "intro": "The scope stays central, with homing and pilot captions on the left and tools on the right. Instructor flight controls remain instructor-only; student data stays appropriate to the mode.",
      "pointers": [
        "Centre: scope or QGH homing instrument. Left: homing and pilot transmission; instructor aircraft controls above.",
        "Right: Session and display/help tools. Flight commands remain on the instructor position.",
        "Drag an empty panel title; focus the title and use arrow keys when needed. × closes; − folds; reset restores position.",
        "On phones the tools scroll and radio panel sits below the instrument. Hiding it is reversible.",
        "Matching layout never reveals hidden instructor aircraft data."
      ]
    },
    {
      "id": "meeting-room",
      "title": "Optional Google Meet for exercise conversation",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [
        "startSetupStatus",
        "openStartSetup",
        "start-setup-status",
        "open-start-setup"
      ],
      "anchor": "voice",
      "priority": true,
      "match": "\\b(?:(?:without|optional).*meet|google meet|meet room|meeting room|video call|conference|voice (?:chat|call)|talk (?:to|with) (?:the |my )?(?:student|instructor|controller)|talk to each other|create (?:a )?meeting|join meet|startup(?: steps)?|start (?:disabled|unavailable|blocked)|why (?:can.?t|cannot|won.?t)(?: i| we)? (?:start|run))\\b",
      "text": "Online room connects instructor and controller on different devices with internet on both, including devices in the same room. Share the exercise PIN, admit the controller and wait for Ready, then Start/Run. Google Meet is optional: a meeting link or audio confirmation is never required for Start, Resume or manual time advance. People in the same room can speak directly, and remote users may choose Meet or another voice channel. To use Meet, open Session → Google Meet · optional exercise voice. In Google Meet choose New meeting → Create a meeting for later, copy the link and Share meeting link in the simulator. After admission and Ready, the controller can Join Meet. Check you can hear each other and keep the call open during the exercise and debrief. The audio checkbox records a voluntary check; the simulator cannot detect or join a Google connection for you. A changed link or reconnect resets that check without blocking exercise controls. The simulator connection, admission and Ready requirements still apply. Local Procedural may run without a controller; online Procedural and instructor QGH/SRE/SRA require an admitted Ready controller. Before Start lists the required exercise steps and labels voice as optional.",
      "questions": [
        "Can the instructor create a Google Meet room?",
        "How can student and instructor talk to each other online?",
        "Where do I paste the meeting link?",
        "Why can the Procedural student not see Join Meet before Ready?",
        "Can I join Meet after instructor admission?",
        "Does Google Meet work offline?",
        "Why is Start unavailable online?",
        "Do we use Google Meet throughout the exercise?",
        "Why must I check audio again after reconnecting?",
        "Why can't I Start?",
        "Why is Start disabled?",
        "Where are Startup steps?",
        "Can I run a local Procedural exercise without a controller?",
        "Can we start without Google Meet?",
        "Can different devices in the same room work without a meeting link?"
      ],
      "pointers": [
        "Google Meet is optional for every connection mode.",
        "For remote voice: create a meeting, share its link and check both participants can hear.",
        "For different devices in the same room: choose Online room; a meeting link is not required."
      ]
    },
    {
      "id": "meeting-debrief",
      "title": "Share the review screen for a debrief",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [],
      "anchor": "voice",
      "priority": true,
      "match": "\\b(?:screen shar(?:e|ing)|shar(?:e|ing) (?:the |my )?(?:screen|review|replay)|present now|debr(?:ief|eif)(?:ing)?(?:.*(?:meet|online|screen))?|echo|headphones.*meet|meet.*headphones)\\b",
      "text": "Keep the same Meet call open throughout training. For debrief, pause or terminate the exercise and open Review. In the joined Google Meet call choose Present now → A tab or A window, select the simulator review and Share. Share the review when you are ready to discuss instructor truth; live exercise screens keep the controller's information separate. Keep the simulator instructor position open while you present. Use headphones for the conversation. If sound echoes, keep simulator pilot voice muted and use the pilot captions; check that only one nearby device has its microphone and speaker active. Meeting host or organisation settings may restrict presenting. Stop presenting in Meet when the debrief finishes.",
      "questions": [
        "How do I debrief by sharing my screen?",
        "How do I share the replay in Google Meet?",
        "Where is Present now?",
        "Why is there echo during the online exercise?",
        "Should simulator pilot audio be on during Meet?",
        "Can I screen share the instructor review?"
      ]
    },
    {
      "id": "exercise-time",
      "title": "Exercise time starts at zero",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [
        "clock",
        "clock-state",
        "step"
      ],
      "anchor": "exercise",
      "priority": true,
      "match": "\\b00 00 00\\b|\\b(?:scenario clock|scenario time|exercise time|elapsed clock|timer.*(?:start|zero)|clock.*(?:start|begin)|(?:start|begin).*clock|procedural.*clock)\\b",
      "text": "Exercise time begins at 00:00:00 in instructor QGH/SRE/SRA and Procedural. Hours, minutes and seconds show elapsed simulated exercise time on the instructor, controller and review displays. Start/Run advances the exercise; Pause freezes it. Procedural +1 min explicitly advances the paused exercise by one minute. The clock is independent of the device's current time and connection duration. Joining or admission does not start aircraft movement: any admitted controller must be Ready and the instructor must press Start/Run. Review uses the recorded exercise timeline. QGH WAITING means startup has an unfinished step; the message beside Start names it. Startup steps opens Session to share the PIN, Admit, wait for Ready and, optionally, open Meet for remote conversation. Meet does not block Start.",
      "questions": [
        "Does the exercise timer start at zero?",
        "What does 00:00:00 mean?",
        "Is Exercise time my computer's current time?",
        "Does connecting to the instructor start the clock?",
        "Does Pause freeze Exercise time?",
        "What does +1 min do to Exercise time?"
      ]
    },
    {
      "id": "training-time",
      "title": "Real time, training acceleration and aircraft motion",
      "topics": [
        "suite",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [
        "trainingTimeRate"
      ],
      "anchor": "exercise",
      "priority": true,
      "match": "\\b(?:real time|realtime|training (?:time|clock|acceleration)|time (?:scale|rate)|simulation (?:time|clock|rate)|240 knots|knots.*(?:distance|minute)|turn radius|rate of turn|aircraft realism|stopwatch|operator timer|ground ?speed|airspeed|wind drift|ias|aerodynamic|performance limits|resume flight|browser paused|processing gap)\\b",
      "text": "Single and Tactical QGH run at 1×. Their operator Stopwatch starts at 00:00:00 and has independent Start/Stop/Reset controls; recorded flight and replay timestamps use simulated elapsed time. Instructor-led QGH, SRE/vectoring and SRA start at real-time 1×. Choose Clock → Training time to opt into 5× or 10× acceleration. At the default 1×, one exercise second equals one real second. Procedural runs at 1×. Individual replay 1× means one recorded second per real second; 2×, 3× and 10× remain available. Replay pause excludes waiting time and playback never changes the completed flight. Faster training time advances flight and simulation clock together; rates retain their configured values per simulated second or minute. At 240 kt with no wind, straight flight covers 4 NM per simulated minute; a 3°/s turn covers 180° in 60 simulated seconds. Single/Tactical and instructor QGH/SRE/SRA use configured ground speed without wind drift. Procedural airborne speed is through-air speed with the configured steady wind added; Speed kt therefore differs from resultant ground speed when wind is nonzero. No IAS/altitude conversion is modelled. In Single/Tactical a browser processing gap above two seconds freezes aircraft and stopwatch; Stopwatch → RESUME FLIGHT explicitly resumes aircraft and restores the stopwatch only if it had been running; an intentionally stopped stopwatch stays stopped. Instructor-led workspaces pause after a processing gap and require Resume/Run. These are calibrated training kinematics with configured speed, turn and climb/descent rates. Named aircraft types are training presets; the model does not simulate bank/roll, thrust, mass, stalls or aircraft-specific aerodynamic envelopes.",
      "questions": [
        "Does the aircraft fly in real time?",
        "How do I choose real-time or faster training time?",
        "What changes at 5x training time?",
        "How far does 240 knots travel in one minute?",
        "How does rate of turn affect the turn radius?",
        "Where is Resume flight after the browser paused?",
        "Does aircraft type set realistic performance limits?",
        "Does Speed kt mean airspeed or groundspeed?",
        "Does Procedural wind change ground speed?",
        "Is IAS converted for altitude?"
      ]
    },
    {
      "id": "local-pin-recovery",
      "title": "Update safely or recover a rejected local PIN",
      "topics": [
        "suite",
        "qgh",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [],
      "anchor": "session",
      "priority": true,
      "match": "\\b(?:wrong|incorrect|expired|rejected|invalid)\\b.*\\bpin\\b|\\bpin\\b.*\\b(?:wrong|incorrect|expired|rejected|invalid|not working)\\b|\\b(?:update available|update the app|update simulator|update safely|cached layout|older layout|header looks different|unstyled header|missing header icons)\\b",
      "text": "Update outside the exercise: finish first, return to Suite home or the exercise entry page, accept Update available · reload if offered, then reopen your exercise flow. On Home, if the title is underlined or the header icons are missing, reload the page while online. If an update is waiting, select Update available · reload near the bottom of Home. Your saved exercises stay on this device. For a rejected PIN, check that both positions use the same Exercise connection. This device needs the same PC, browser profile and site address; other devices need Online room with internet on both. Copy the PIN currently shown in the instructor Session panel. If an older cached release rejected it, update at entry before creating a new session and sharing its new PIN. An old PIN does not join a newly created session.",
      "questions": [
        "Why is my PIN rejected?",
        "Incorrect session PIN",
        "The local PIN is not working",
        "Where can I update the app?",
        "Why are the header icons missing?"
      ]
    },
    {
      "id": "mobile-workspace",
      "title": "Use the suite on a small screen",
      "topics": [
        "suite",
        "qgh",
        "procedural",
        "qgh-individual",
        "qgh-instructor",
        "sra"
      ],
      "controls": [],
      "anchor": "scope",
      "priority": true,
      "match": "\\b(?:small screen|landscape|screen clipped|buttons off screen|scope disappeared|radar too small|scroll (?:the )?workspace|scroll ?bars?|scrolling)\\b",
      "text": "Select an aircraft in the traffic row and use Left now, Stop turn and Right now below the scope. The target-heading field and buttons wrap together on small screens. More controls opens the scrollable Aircraft controls drawer; Close or Escape returns to the scope. The shared instructor layout keeps status, clock and exercise actions together, with homing and pilot captions below the plot. Options reveals display settings and minimises at Start/Run. Swipe long traffic and tool rows sideways, or drag the visible horizontal track below the row. Scroll long forms and review panels vertically. Use landscape for SRE/SRA controller displays. The compact Saarthi button opens help on request while traffic is running.",
      "questions": [
        "The scope disappeared on my phone",
        "How do I use landscape?",
        "Buttons are off screen"
      ]
    },
    {
      "id": "logout-position",
      "title": "Log out and return to ATS suite Home",
      "topics": [
        "suite",
        "qgh",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [
        "workspaceLogout"
      ],
      "anchor": "session",
      "priority": true,
      "match": "\\b(?:log ?out|log ?off|leave (?:this |the |my )?(?:desk|position))\\b",
      "text": "From the live desk, open Settings and choose Leave exercise. The confirmation reads ‘Log out and return to ATS suite Home? Current exercise progress will be lost.’ Cancel or Escape preserves the current attempt. Log out discards this tab’s current exercise progress and recovery. Saved starting exercises are retained. End exercise opens the debrief.",
      "questions": [
        "Where is Logout?",
        "Can I log out during an exercise?",
        "Does Cancel on Logout keep my progress?",
        "How do I leave the student position?",
        "How do I log out after review?",
        "Does Logout remove my saved exercises?",
        "Can Escape cancel Logout?",
        "Why is there no Logout button on the opening QGH page?",
        "Why is Logout hidden before starting traffic?"
      ]
    },
    {
      "id": "online-recovery",
      "title": "Online room unavailable or picture frozen",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [],
      "anchor": "session",
      "priority": true,
      "match": "\\b(?:reconnect|disconnected|lost link|stale|network error|failed to fetch|connection lost|internet.*lost|(?:cannot|can.t) reach the online room service|online room.{0,24}(?:unavailable|timed out|took too long|not working|won.t open))\\b",
      "text": "If an online room cannot open, check internet access on both devices and retry the same action. If other sites open and the room still cannot connect, ask the simulator administrator to check the room service. If the simulator rejects a PIN, check the six digits in the instructor’s Session panel and select Online room on both devices. For one-PC training, you can choose This device on both desks and start a local room in two windows of the same browser profile and site. During an exercise, keep the instructor window open. A lost connection pauses the exercise. Reconnect the controller, then resume. QGH/SRE/SRA can restore the same instructor tab paused after refresh with its PIN, student seat and review. In Procedural use the offered reconnect flow. Reloaded pilot audio starts muted.",
      "pointers": [
        "Room unavailable at setup? Check internet on both devices and retry. If the problem persists, ask the simulator administrator to check the room service.",
        "PIN rejected? Select Online room on both devices and copy the current PIN from the instructor’s Session panel.",
        "Picture frozen during training? Keep the instructor desk open, reconnect the controller and then resume."
      ],
      "questions": [
        "My trainee has a frozen display",
        "The student lost connectivity",
        "Can I refresh the instructor?",
        "Why is the online room not working?",
        "I can’t reach the online room service",
        "The online room timed out"
      ]
    },
    {
      "id": "extended-screens",
      "title": "Best offline setup: two extended screens",
      "topics": [
        "suite",
        "qgh",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [],
      "anchor": "connection",
      "priority": true,
      "match": "\\b(?:extend|extended|duplicate|second screen|second monitor|two screens|2 screens|two monitors|2 monitors|dual monitor|screen 2|another monitor)\\b",
      "text": "For the best offline instructor-led exercise, use one PC and two monitors in Extend mode. On Windows press Windows + P → Extend. Open instructor and student in separate windows of the SAME browser profile. Drag the student window to screen 2; Windows + Shift + Left/Right Arrow moves a window between monitors. Do not choose Duplicate: it reveals the instructor picture. One PC still shares one mouse pointer and keyboard focus. The student gives verbal instructions while the instructor operates the aircraft.",
      "questions": [
        "How do I put the pupil on another monitor?",
        "Best offline display arrangement",
        "Both monitors show identical pictures",
        "Can I use two keyboards independently?"
      ]
    },
    {
      "id": "connections",
      "title": "Offline and online: which connection?",
      "topics": [
        "suite",
        "qgh",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [],
      "anchor": "connection",
      "priority": true,
      "match": "\\b(?:online|internet|supabase|different (?:devices|systems|pcs|computers)|same (?:pc|browser)|offline capability|connection mode|another (?:pc|computer|device))\\b",
      "text": "At either instructor-led entry page, choose Exercise connection above the Instructor setup and Controller position cards. This device / offline: use the SAME PC, SAME browser profile and exact same site address, with instructor and student in separate windows. Online room: use DIFFERENT PCs/devices, with internet on both. Choose the same connection mode and PIN, then Admit → Ready → Start/Run. QGH instructor-led, SRE/vectoring, SRA and Procedural support both choices. QGH role links and its inline PIN request carry the selected connection to the next page. Keep the instructor window open. Separate PCs without internet cannot share a live exercise in this release.",
      "intro": "Use the instructor's connection mode and PIN. This device needs the same PC and browser profile. Online room connects different devices with internet on both. If the room service is unavailable, check the connection and retry. Keep both positions open.",
      "questions": [
        "Can my instructor use another laptop?",
        "Can we train without WiFi?",
        "Can two computers connect without internet?",
        "Is Supabase used for QGH and SRA?",
        "Where do I select the connection before joining?",
        "Will the QGH entry page keep my connection choice?"
      ],
      "pointers": [
        "This device: one PC, the same browser profile and separate instructor/student windows.",
        "Online room: different devices with internet on both, including devices in the same room.",
        "Google Meet is optional; choose it when you need remote voice or screen sharing."
      ]
    },
    {
      "id": "guided-tour",
      "title": "Guided tour of the current screen",
      "topics": [
        "suite",
        "qgh",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [],
      "anchor": "tour",
      "priority": true,
      "match": "\\b(?:guided tour|screen tour|walkthrough|walk through|show me around|where are the controls)\\b",
      "text": "Individual QGH can show a short introduction during setup. For Procedural and instructor-led training, open Guided tour when you want help; you can join, mark Ready and start without opening it. Next highlights the essential controls. Close tour, Skip tour or Escape dismisses it. You can reopen Guided tour before Start, while paused or during review. Run closes all tour overlays without pausing or changing the exercise. The first instructor Start may show a short mouse-control reminder inside the controls shelf. Phone users use the aircraft arrows and Stop turn.",
      "questions": [
        "Show me around the simulator",
        "Where are all the buttons?",
        "How can a beginner learn the interface?"
      ]
    },
    {
      "id": "help-limits",
      "title": "How Saarthi can help",
      "topics": [
        "suite",
        "qgh",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [],
      "anchor": "help",
      "priority": true,
      "match": "\\b(?:embeddings?|rag|llm|artificial intelligence|limitations?|learning|trained|smart answers|update (?:the )?guides)\\b",
      "text": "From an entry screen, open Settings and select Ask Saarthi. During an exercise, choose Help on the desk. Ask “Why can’t I start?” to check admission and Ready status for your position. In Procedural, ask “Where do I draw an ATS route?” and choose Show me to highlight the next available control. Choose the control yourself to proceed. Ask “Tell me more” for an example or the relevant Training guide section. For “How do I save?”, choose what you want to keep. Saarthi works offline using the same release knowledge as the Training guide and screen tour. It does not inspect live traffic or invent operational clearances. Every feature change must update this shared knowledge before release. I am also learning. If I’m unable to answer, please refer to the training guide.",
      "questions": [
        "Are you a real AI?",
        "Can you see my aircraft?",
        "Can I open Saarthi while the exercise is running?",
        "Are answers automatically updated?"
      ]
    },
    {
      "id": "turn",
      "title": "Turn left or right",
      "topics": [
        "procedural"
      ],
      "controls": [
        "quick-left",
        "quick-right",
        "quick-stop",
        "quick-heading-form",
        "quick-heading",
        "quick-heading-left",
        "quick-heading-right",
        "quick-more"
      ],
      "anchor": "aircraft",
      "match": "\\b(?:turn|turning|steer|heading|left|right)\\b",
      "text": "Single-click or tap an aircraft to select and transmit for D/F; a mouse click waits briefly to recognise a double-click. Double-left-click turns left now, double-right-click turns right now. Press and release the middle mouse button without dragging to stop: a click on an aircraft selects and stops that aircraft; a blank-scope click stops the selected aircraft. The command completes once on release, even outside the scope. Dragging or cancelling the press sends no command. On phones use Left now / Right now / Stop turn below the scope. More controls opens Aircraft controls: enter Heading °T and choose Turn left or Turn right for a target heading, or set speed, level and orbit controls.",
      "questions": [
        "How to turn right?",
        "How do mouse clicks work?",
        "Can I type a target heading?",
        "Where is More controls?",
        "How does centre mouse click work?"
      ],
      "intro": "Click an aircraft to select and transmit. Double-left/right clicks turn; middle-click stops on release. Click blank scope with the middle button to stop the selected aircraft; a drag sends no command. On a phone, select it and use the arrows and Stop turn. More controls opens Heading °T."
    },
    {
      "id": "stop-turn",
      "title": "Stop a turn",
      "topics": [
        "procedural"
      ],
      "controls": [],
      "anchor": "aircraft",
      "match": "\\b(?:stop|end|cancel|level)\\b.*\\b(?:turn|turning|wings|orbit)\\b|\\bwings level\\b",
      "text": "Middle-click by pressing and releasing the middle mouse button without dragging. A click on an aircraft selects and stops it; a click on blank scope stops the selected aircraft. Release completes the command once even if the pointer is outside the scope; a drag or cancelled press sends no command. You can also select the aircraft and press Stop turn. It stops changing heading at the current heading and exits an orbit immediately. Leave orbit / hold requests an exit after the current lap.",
      "questions": [
        "Can I middle-click blank scope to stop the selected aircraft?",
        "Does middle click stop on press or release?",
        "Why does dragging with the middle button not stop the turn?"
      ]
    },
    {
      "id": "orbit",
      "title": "Orbit and leave an orbit",
      "topics": [
        "procedural"
      ],
      "controls": [],
      "anchor": "aircraft",
      "match": "\\borbit|circle|circling\\b",
      "text": "Select the aircraft, open Aircraft controls (or More controls), then choose Orbit left or Orbit right. Leave orbit / hold requests an exit after the current lap. Stop turn exits immediately. The exercise must be running for movement.",
      "questions": []
    },
    {
      "id": "speed-level",
      "title": "Speed, climb and descent",
      "topics": [
        "procedural"
      ],
      "controls": [
        "scope-speed-form",
        "scope-level-form",
        "climb-to",
        "descend-to"
      ],
      "anchor": "aircraft",
      "match": "\\b(?:speed|altitude|climb|descend|descent|flight level|height|level)\\b",
      "text": "Select the aircraft → More controls / Aircraft controls. Enter speed in knots and press Set speed. For altitude, choose feet QNH or Flight level, enter the target, then use Set level, Climb to or Descend to. Climb/descent follows the configured rate. Configure QNH before assigning levels.",
      "questions": []
    },
    {
      "id": "transmit",
      "title": "Transmit and read the bearing",
      "topics": [
        "procedural"
      ],
      "controls": [
        "quick-transmit",
        "bearing-type",
        "transmit-form"
      ],
      "anchor": "pilot",
      "match": "\\b(?:transmit|transmission|talk|pilot readback|readbacks?|qdm|qte|homing|bearing|df)\\b",
      "text": "Click/tap an aircraft or use quick Transmit for D/F. In Pilot transmission, type a message and choose Transmit custom message to send your own pilot caption. The bearing ray and homing display follow the transmitting aircraft. QDM is magnetic homing; QTE is true bearing. More controls → Bearing display sets the released hold from 2–30 seconds; new exercises use 10 seconds. Pilot captions appear in red.",
      "questions": [
        "Does clicking an aircraft transmit?",
        "How do I send a custom message?",
        "What does QDM mean?"
      ],
      "intro": "Pilot captions and homing sit beside the aircraft controls. Click or Transmit obtains D/F; Pilot transmission also accepts your custom message. Student scope receives bearings, not instructor truth."
    },
    {
      "id": "sweep",
      "title": "Radar scan and RPM",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [
        "trail-count"
      ],
      "anchor": "scope",
      "match": "\\b(?:radar sweep|sweep|scanning|rpm|revolutions?|rotation|scan speed)\\b",
      "text": "SRE/SRA uses a 4 simulated-second scan period (15 RPM at 1×). One revolution takes 4 real seconds at 1×, 0.8 real seconds at 5× and 0.4 real seconds at 10×. The sweep rotates clockwise from the radar origin and pauses with the exercise. Its narrow beam and trailing glow are visual cues; they do not change radar detection or aircraft movement. Instructor truth remains continuous. Controller radar returns update on beam crossing and remain at their sampled position until the next observation. The same workspace layout therefore does not mean identical aircraft data. A pilot Position report is a separate transmission. Choose trail length in scope options; a visual sweep does not reveal hidden aircraft on the Procedural student screen.",
      "questions": [
        "How do I set radar RPM?",
        "The trail is not visible",
        "How many history dots?"
      ],
      "intro": "The clockwise scan completes a revolution every 4 simulated seconds and pauses with the exercise. Student plots update at beam crossing; the matching instructor shell retains continuous truth.",
      "pointers": [
        "Clockwise scan: one revolution every 4 simulated seconds (15 RPM at 1×).",
        "Pause freezes the scan. Exercise speed changes the real time per revolution.",
        "Student radar plots update on beam crossing; instructor truth remains continuous.",
        "Position report is a radio transmission, separate from sampled radar returns."
      ]
    },
    {
      "id": "roster-mobile",
      "title": "Starting traffic first, airspace separately",
      "topics": [
        "procedural"
      ],
      "controls": [
        "setup",
        "prepare-traffic",
        "traffic-setup",
        "prepare-traffic-next",
        "prepare-save-load",
        "prepare-airspace-library"
      ],
      "anchor": "traffic",
      "match": "\\b(?:callsigns?|scroll|roster|keyboard|phone|mobile|aircraft count|add aircraft|generate traffic)\\b",
      "text": "Choose Exercise connection → Set up starting traffic. The opening setup page contains only the initial traffic form: exercise family, title and 1–20 aircraft with their own callsign, position, heading, level, speed, turn / vertical rates, spawn time and compass condition. Phone cards scroll vertically; Jump to aircraft finds a callsign. Prepare airspace offers Published airspace, Draw on chart or Enter coordinates. Setup type in Save or load selects Airspace only (chart) or Complete exercise (aircraft + chart) and shows one library at a time; Advanced tools contains optional settings and sample traffic. Back to traffic setup retains your entries. Create exercise applies the roster and opens the workspace paused; save or discard chart drafts first. For an existing exercise, Return to exercise keeps progress and leaves roster edits unapplied. Creating traffic preserves the bearing-display hold time selected in the airspace settings.",
      "questions": []
    },
    {
      "id": "traffic-return-exercise",
      "title": "Return from traffic setup to the same exercise",
      "topics": [
        "procedural"
      ],
      "anchor": "traffic",
      "match": "\\b(?:return to (?:the )?exercise|back to (?:the )?scope|return from traffic|leave traffic setup|traffic setup.*progress)\\b",
      "text": "When you reopen traffic setup for an already created exercise, Return to exercise restores its scope without creating a replacement. The same aircraft, applied airspace, elapsed time, PIN and exercise records are kept. Opening traffic setup pauses a running exercise; Return to exercise leaves it paused, so select Run when ready. If the exercise has ended, Return opens Review and does not reopen the exercise automatically. Roster edits remain draft entries and Return does not apply them. Use Create exercise and confirm replacement to apply those traffic changes; this creates a replacement exercise with a new PIN. A fresh room requires Create exercise, Load of a saved full starting exercise, a restored current progress file or loaded Sample traffic before it can Run. Before Create exercise, the fresh airspace preparation scope shows only the chart; sample traffic is hidden and cannot be controlled. The Aircraft & radio box and its Controls toggle are hidden too. Create or Load activates your configured roster and restores those controls. Creating starting traffic keeps your chosen D/F hold time.",
      "questions": [
        "How do I return to the exercise from traffic setup?",
        "Can I go back to the scope without creating traffic again?",
        "Will Return to exercise lose my progress?",
        "Does Return to exercise apply my traffic edits?",
        "Why is there no aircraft on the airspace preparation scope yet?"
      ],
      "controls": [
        "setup",
        "prepare-traffic",
        "prepare-traffic-next",
        "traffic-return-exercise"
      ],
      "priority": true
    },
    {
      "id": "run-pause",
      "title": "Run, pause and resume",
      "topics": [
        "procedural"
      ],
      "controls": [
        "resume",
        "pause",
        "step",
        "setup",
        "prepare-traffic",
        "open-start-setup"
      ],
      "anchor": "exercise",
      "match": "\\b(?:run|pause|resume|start|nothing moves|not moving|stopped)\\b",
      "text": "For a fresh instructor room, first use Set up starting traffic → Create exercise, Load a saved full starting exercise, restore a current progress file or load Sample traffic. Successful progress restore or sample loading makes that exercise available to Run without creating its traffic again. Preparing airspace alone does not apply the roster. Startup steps returns to traffic setup when this is missing. Run starts or resumes the same exercise after any admitted controller is Ready. Pause freezes traffic, clock and radar sweep. +1 min advances one minute. Status, clock and exercise actions stay together at the top. Options minimises when Start/Run begins; reopen it when needed. Terminate finishes the exercise for review; Reopen restores it paused. A Google Meet call remains separate from the exercise clock.",
      "questions": [],
      "intro": "Create exercise or Load a full starting exercise first. Admit the controller and wait for Ready, then Run. Pause freezes clock and traffic. The red Terminate button finishes the attempt."
    },
    {
      "id": "session-isolation",
      "title": "Separate exercises and student PINs",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [],
      "anchor": "session",
      "match": "\\b(?:multiple|many users|same time|different users|separate|another device|another phone|remote|load balanc|independent)\\b",
      "text": "Each instructor room has its own exercise, PIN, aircraft and clock. A student joins only that room and must be admitted. This device / offline is limited to one PC and the same browser profile; two extended screens are recommended. Online room connects different devices with internet on both. The instructor tab must stay open; lost connectivity pauses traffic. Only the student projection is shared.",
      "questions": []
    },
    {
      "id": "qgh-turn",
      "title": "Turn controls in QGH",
      "topics": [
        "qgh",
        "qgh-individual"
      ],
      "controls": [],
      "anchor": "individual",
      "match": "\\b(?:turn|turning|left|right|heading|steer|stop turn|middle (?:mouse )?click|centre (?:mouse )?click)\\b",
      "text": "Normal QGH: enter the target heading and choose Turn left or Turn right. U/S Compass: use Turn left now / Turn right now and Stop turn now for a timed turn. In Tactical select the intended aircraft first. Individual practice uses its manual controller controls.",
      "questions": []
    },
    {
      "id": "instructor-turn",
      "title": "Instructor-led turn controls",
      "topics": [
        "qgh-instructor",
        "sra"
      ],
      "controls": [],
      "anchor": "aircraft",
      "match": "\\b(?:turn|turning|left|right|heading|steer|stop turn)\\b",
      "text": "Single-click an aircraft to select it and transmit: QGH gives D/F; SRE/SRA gives a pilot position report. Double-left/right mouse clicks turn left/right now. A middle click completes once on release: clicking an aircraft selects and stops it; clicking blank scope stops the selected aircraft. Release can be outside the scope; dragging or cancelling sends no command. On phones use the arrows and Stop turn. More controls opens Aircraft controls: enter a magnetic target in Heading °M for a directed turn. U/S Compass uses timed Left now / Right now and Stop. The student gives instructions; the instructor flies.",
      "questions": [
        "How to turn right?",
        "Can I type a heading?",
        "Does clicking transmit?",
        "Centre mouse click stops turn?",
        "Can I middle-click blank scope to stop the selected aircraft?",
        "Does middle click stop on press or release?"
      ],
      "intro": "Click an aircraft to select and transmit. Double-left/right clicks turn; middle-click stops on release. A blank-scope middle click stops the selected aircraft; a drag sends no command. On a phone, use the arrows and Stop turn. More controls opens Heading °M, speed and level."
    },
    {
      "id": "terminate-exercise",
      "title": "Terminate and reopen a Procedural exercise",
      "topics": [
        "procedural"
      ],
      "controls": [
        "terminate",
        "terminate-quick",
        "keep-exercise",
        "exercise-notice"
      ],
      "anchor": "review",
      "priority": true,
      "match": "^(?!.*\\bhome\\b).*(?:\\b(?:terminate|terminated|termination)\\b|\\b(?:end|finish|stop) (?:the |this |my )?(?:exercise|session)\\b)",
      "text": "On the instructor scope, press the red ■ Terminate exercise button and confirm. The green Keep exercise button cancels. Traffic stops and the instructor review opens. The student console shows EXERCISE TERMINATED in a red banner that briefly pulses, then remains visible; an open student drawer closes to reveal it. Reduced-motion settings disable the pulse. Students cannot terminate or reopen the instructor exercise. Reopen exercise restores the same traffic and records paused, and clears the student ending message; Run continues. Use Pause for a temporary stop. ATS suite Home in the instructor review returns to the suite home page; Reopen keeps the current exercise for continued training.",
      "questions": [
        "How do I finish this session?",
        "Where is the red end button?",
        "Will the student see exercise terminated?",
        "Does ending the instructor session show on the student screen?"
      ]
    },
    {
      "id": "review-controls",
      "title": "Review and replay without covering the plot",
      "topics": [
        "suite",
        "qgh",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [
        "traffic-review",
        "reviewSuiteHome",
        "review-suite-home",
        "review-download-setup",
        "review-download-progress",
        "template-import",
        "template-load",
        "downloadReviewSetup",
        "reviewSetupStatus"
      ],
      "anchor": "review",
      "priority": true,
      "match": "\\b(?:replay|review|debrief|timeline|separation cue|zoom.*(?:bar|toolbar)|toolbar.*(?:cover|plot)|download.*(?:exercise setup|current progress)|starting setup (?:unavailable|missing))\\b|\\b(?:home.*(?:review|terminat|ended)|(?:review|terminat).*home|return to (?:the )?ats (?:simulator )?suite home)",
      "text": "Terminate before review. Individual QGH replays the recorded flight path, with controls below the plot. Procedural Review offers animated Top, Side · altitude and 3D schematic views at the same replay time. Choose Aircraft to highlight one track and filter its events; select a timeline marker or a Commands & events item to seek to that recorded time. Cues show measured spacing against the configured threshold, the sampled cue interval and duration, plus the supplied source, applicability, evidence and instructor assessment. Red marks a configured threshold warning; amber asks for instructor assessment, and a satisfied measurement stays neutral. These are configured training cues, not a complete Doc 4444 decision; no cue at a sample does not establish safe separation. The instructor checks authorised minima and prerequisites. The 3D view exaggerates altitude, and replay never alters the completed exercise. In Procedural Review, use Download exercise setup before Logout or Home to keep the initial aircraft positions and complete starting airspace, including any map image, as a reusable JSON file. The simulator captures this setup before the first Run or +1 min; the file resets time, events, reports and radio for a new exercise and contains no PIN or room tokens. Later movement and termination do not replace these starting positions. To reuse it, open Prepare airspace → Save or load → Setup type: Complete exercise (aircraft + chart) → Import exercise file, then select the record and Load. Import stores the file; Load opens the starting exercise paused. Download current progress is separate: it keeps the current attempt and records rather than resetting to its start. Older underway exercises without a captured starting setup cannot reconstruct it; use Download current progress instead. After terminating an Instructor QGH/SRE/SRA or Procedural exercise, ATS suite Home in the review screen returns to the ATS Simulator Suite home page. Use Restart for another attempt or Replay to inspect the recording; Home is a separate exit from review. QGH/SRE/SRA Review also offers Download exercise setup. It saves the initial aircraft, exercise family, radar settings and airspace, with no PIN or connection credentials. Flight movement and later traffic-form drafts do not change this download. Import it under Saved exercises to reuse it. Restart Exercise restores the original setup to the form. QGH/SRE/SRA replay tags show the speed recorded at that moment; an older recording without speed shows — KT.",
      "questions": [
        "The replay buttons cover my track",
        "How do I watch my flight again?",
        "How do I seek to a command in review?",
        "What do the separation cues mean?",
        "Where is Home after termination?",
        "How do I return to ATS Simulator Suite home from review?",
        "How do I download exercise setup after termination?",
        "How do I download current progress?",
        "Starting setup unavailable: what can I download?",
        "How do I download the original QGH exercise after termination?"
      ],
      "pointers": [
        "Terminate first, then use Review to inspect the track, timing and recorded events.",
        "Pause replay at a command and compare the instruction with the aircraft response.",
        "Download the exercise setup for reuse; save current-progress records separately when offered.",
        "Suite home returns to the application entrance."
      ]
    },
    {
      "id": "terminate-location",
      "title": "Find Terminate across the suite",
      "topics": [
        "suite",
        "qgh"
      ],
      "controls": [],
      "anchor": "review",
      "priority": true,
      "match": "\\b(?:terminate|terminated|termination)\\b|\\b(?:end|finish|stop) (?:the |this |my )?(?:exercise|session)\\b",
      "text": "Procedural and Instructor QGH + SRA have a red Terminate exercise control at the instructor workspace. Individual QGH has TERMINATE EXERCISE in controller controls. Confirming ends traffic and opens review. The student cannot terminate an instructor exercise.",
      "questions": [
        "Where is terminate?",
        "I cannot see the terminate button",
        "How do I end the exercise?"
      ]
    },
    {
      "id": "terminate-instructor",
      "title": "End an instructor-led exercise",
      "topics": [
        "qgh-instructor",
        "sra"
      ],
      "controls": [],
      "anchor": "review",
      "priority": true,
      "match": "\\b(?:terminate|terminated|termination)\\b|\\b(?:end|finish|stop) (?:the |this |my )?(?:exercise|session)\\b",
      "text": "After creating an instructor-led session, TERMINATE is beside Start and Pause. It becomes available once the exercise has started and remains available when paused. Terminate ends the shared exercise and opens the instructor review; the student sees Exercise complete. Student displays cannot terminate it. Use Pause for a temporary stop. ATS suite Home in review returns to the suite home page; Restart exercise prepares another attempt.",
      "questions": [
        "Where is terminate?",
        "I cannot see the terminate button",
        "How do I end the exercise?"
      ],
      "intro": "Admit the controller and wait for Ready, then Start. Pause freezes traffic. The red Terminate button ends the attempt for both positions and opens review."
    },
    {
      "id": "terminate-individual",
      "title": "End Single or Tactical QGH",
      "topics": [
        "qgh-individual"
      ],
      "controls": [],
      "anchor": "review",
      "priority": true,
      "match": "\\b(?:terminate|terminated|termination)\\b|\\b(?:end|finish|stop) (?:the |this |my )?(?:exercise|session)\\b",
      "text": "TERMINATE EXERCISE is in the controller controls after starting Single or Tactical QGH. Press it and confirm to open the recorded flight-path review. Keep exercise cancels the confirmation without ending the flight. Replay and zoom controls sit below the review plot.",
      "questions": [
        "Where is terminate?",
        "I cannot see the terminate button",
        "How do I end the exercise?"
      ]
    },
    {
      "id": "suite-choice",
      "title": "Choose an exercise",
      "topics": [
        "suite",
        "qgh",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "anchor": "start",
      "match": "\\b(?:which (?:simulator|exercise|mode)|choose (?:a |the )?simulator|what is (?:qgh|sra|sre|procedural)|atss)\\b",
      "text": "Choose QGH for Single or Tactical individual practice. Choose Instructor for shared QGH, SRE/vectoring or Surveillance Radar Approach (SRA). Choose Procedural for Aerodrome, Approach or Area control. The Training guide uses the same three choices as the suite home.",
      "questions": [
        "Which simulator should I choose?",
        "What is QGH?",
        "Where is vectoring?"
      ],
      "priority": true,
      "controls": [],
      "pointers": [
        "QGH: Single or Tactical individual practice.",
        "Instructor: shared QGH, SRE/vectoring or SRA.",
        "Procedural: Aerodrome, Approach or Area control."
      ]
    },
    {
      "id": "session",
      "title": "Create, admit and start",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "anchor": "session",
      "match": "\\b(?:join|admit|admission|ready|six digit|6 digit|session pin|share.*pin|find.*pin|where.*pin)\\b",
      "text": "Choose Exercise connection above the two entry cards. Instructor: Open instructor setup, create the exercise, then open Session on the tool rail and share its six-digit PIN. A new room resets admission and display status. Controller: use the Controller position card, enter the PIN and press Request to join. Procedural also requires your name; QGH Request to join carries the selected connection and PIN into the protected controller route and sends the request. Creating a QGH session stays on the instructor desk; it does not open a controller window automatically. Optional Session → Open controller entry opens the same paired entry page with the PIN filled in, and waits for Request to join. A direct controller link returns to that paired entry; an existing admitted seat can still recover after refresh. This does not bypass admission: Instructor → Admit, Controller → Ready, Instructor → Start/Run. This device needs the same PC and browser profile in separate windows. Online room connects different devices with internet on both. Session → Google Meet · exercise voice shares the Google Meet link for conversation throughout the online exercise. After Ready opens the display, Start/Run is available. Use Meet if you need remote conversation; it is optional, including when different devices are in the same room. Keep both simulator positions open.",
      "intro": "Use the instructor's connection choice and six-digit PIN, then Request to join. After admission press Ready; the instructor then starts the exercise. Procedural also asks for your name. QGH's entry-page request keeps the same admission steps.",
      "questions": [
        "How do I join?",
        "Where is my PIN?",
        "What does Ready do?",
        "Can I enter the QGH PIN on the landing page?",
        "Why does only Procedural ask for my name?"
      ],
      "priority": true,
      "controls": []
    },
    {
      "id": "procedural-start",
      "title": "Start Procedural",
      "topics": [
        "procedural"
      ],
      "anchor": "procedural",
      "match": "\\b(?:start|begin|create|set up|setup|configure|first exercise|what next|sample traffic)\\b",
      "text": "Choose Exercise connection → Set up starting traffic. The opening setup page contains only the initial traffic form. Prepare airspace offers three methods: Published airspace, Draw on chart or Enter coordinates, with ARP, feature choices and existing routes/areas directly available. Save or load starts with Airspace only (chart); choose Complete exercise (aircraft + chart) for a starting-exercise library instead. The three airspace methods contain the current tools; the duplicate legacy settings groups have been removed. Back to traffic setup preserves the roster. Create exercise applies it and opens the scope paused. Confirm only when replacing an existing exercise. Under Prepare airspace → Exercise runway, the true runway heading you set applies to both positions. Return to exercise restores the existing attempt or ended Review without applying traffic drafts. Session → Admit → controller Ready → optional voice connection → Run. Startup steps shows remaining requirements. Sample traffic is available under Aircraft controls; current-progress files are in Review. Sample traffic loads a complete sample exercise after replacement confirmation and is available to Run without creating its traffic again. Only the selected chart or full-exercise library is shown.",
      "questions": [
        "How do I start?",
        "Where is the aircraft roster?",
        "How do I set up Procedural?",
        "Why can I not Run before creating traffic?",
        "Why does opening setup show only traffic?",
        "Where is optional sample traffic?",
        "Can I Run optional sample traffic without creating its roster again?"
      ],
      "priority": false,
      "controls": [
        "instructor-login",
        "setup",
        "prepare-traffic",
        "traffic-setup",
        "prepare-save-load",
        "prepare-exercise-library",
        "prepare-sample-traffic",
        "preset-form"
      ],
      "pointers": [
        "Choose Set up starting traffic. When the form opens, enter your aircraft and choose Create exercise.",
        "Prepare airspace inside the workspace: Published airspace, Draw on chart or Enter coordinates.",
        "Admit the controller and wait for Ready if using a paired session.",
        "Run → work the exercise → Terminate → Review. Google Meet is optional."
      ]
    },
    {
      "id": "instructor-start",
      "title": "Start Instructor QGH + SRA",
      "intro": "Open Instructor setup. The formation screen clears when setup is ready. Choose QGH, SRE/vectoring or SRA, prepare the traffic and create the session. Keep this position open while the controller joins.",
      "topics": [
        "qgh-instructor",
        "sra"
      ],
      "anchor": "instructor",
      "match": "\\b(?:start|begin|create|set up|setup|configure|first exercise|what next|sre|vectoring)\\b",
      "text": "Open Instructor setup → Set up starting traffic. Choose QGH, SRE/vectoring or SRA, then set the aircraft; new QGH sessions allow up to 2 aircraft, SRE/SRA up to 24. Aircraft performance folds away optional turn and vertical rates. Prepare airspace & radar is collapsed below traffic for runway, final approach, radar and local training boundary settings. Enter the magnetic runway orientation once. The final approach track follows it unless you select Use a different final approach track. Saved exercises offers Save, Import exercise file and Download. Choosing an exercise under Saved on this device fills traffic setup directly; Rename or remove holds occasional management actions. Opening a saved setup keeps the connection you chose on entry. Create session opens the instructor desk. Use the Session checklist to share the PIN, admit the controller and check Ready. The controller can open Guided tour on request. If an attempt already exists, confirm its replacement or Cancel to keep it. Session → Admit → controller Ready → optional voice connection → Start. Startup steps names missing requirements. Traffic setup pauses and retains the current attempt; Return to exercise restores its desk or ended Review without applying setup edits. More controls opens heading, speed and level controls; the floating Aircraft & radio box and right tool rail remain in the workspace.",
      "questions": [
        "How do I start SRA?",
        "How do I start instructor QGH?",
        "How do I practise vectoring?"
      ],
      "priority": false,
      "controls": [
        "setupPanel",
        "scenarioForm",
        "setupEnvironment",
        "qghSavedExercises",
        "newScenario",
        "returnToExercise",
        "createSession"
      ],
      "pointers": [
        "Set starting traffic and choose QGH, SRE/vectoring or SRA.",
        "Create session → share PIN → admit controller → controller Ready.",
        "Use optional Google Meet for voice; Start becomes available when session requirements are met.",
        "Traffic setup keeps the current attempt; Return to exercise restores it without applying draft edits."
      ]
    },
    {
      "id": "instructor-traffic-return",
      "title": "Return from QGH/SRE/SRA traffic setup without replacing the attempt",
      "topics": [
        "qgh-instructor",
        "sra"
      ],
      "anchor": "instructor",
      "match": "\\b(?:return to (?:the )?exercise|back to (?:the )?scope|return from traffic|traffic setup|leave traffic setup)\\b",
      "text": "Session → Traffic setup opens the starting form while keeping the current exercise. A running exercise pauses. Return to exercise → restores its desk with the same aircraft, exercise time, PIN, controller admission and records; an ended attempt returns to Review. Setup edits stay as drafts and are not applied by Return. Use Start/Resume when ready to continue a paused exercise. Create session applies the displayed setup as a new exercise after replacement confirmation; Cancel or failed online creation keeps the existing attempt. The Review Restart action deliberately prepares a fresh attempt. Changing the draft exercise family does not change the current attempt’s training speed or SRA reference. A failed Create keeps the existing attempt available. A successful replacement starts with its own D/F observations and event list.",
      "questions": [
        "How do I return to my QGH exercise from traffic setup?",
        "Does QGH Traffic setup replace the current exercise?",
        "Will Return to exercise keep the same PIN?",
        "Does changing the draft exercise family affect my current exercise?"
      ],
      "controls": [
        "setupPanel",
        "newScenario",
        "returnToExercise",
        "createSession"
      ],
      "priority": true
    },
    {
      "id": "individual-start",
      "title": "Start Single or Tactical QGH",
      "topics": [
        "qgh",
        "qgh-individual"
      ],
      "anchor": "individual",
      "match": "\\b(?:start|begin|set up|setup|configure|first exercise|what next)\\b",
      "text": "From Individual QGH, choose Single aircraft or Tactical, then select Normal QGH or U/S Compass. Open Runway and tracks to check the magnetic runway orientation and separate inbound and outbound tracks. The runway marking follows the orientation. Review the optional aircraft and airfield settings if your exercise needs them. Start opens the controller console and starts aircraft movement. If Single QGH reloads during a flight, Restore paused exercise returns to the same aircraft and clock in that tab. Select Resume flight in the console when ready. The Stopwatch starts at 00:00:00 and is operated independently with Start, Stop and Reset. Stop pauses this timer while aircraft keep moving. Flight logs and review use recorded simulated elapsed time, independently of the Stopwatch. In Tactical select the intended aircraft before commanding it. The Training Centre holds the accepted radio-call catalogue.",
      "questions": [
        "How do I start individual QGH?",
        "How do I start Tactical?"
      ],
      "priority": false,
      "controls": [],
      "intro": "Check runway, procedure tracks, Normal or U/S Compass and aircraft settings. Start begins aircraft movement. Start the separate Stopwatch when you want to time your procedure. Use the controller controls, then Terminate to review your track.",
      "pointers": [
        "Choose Single or Tactical QGH. When the loading screen clears, choose Normal or U/S Compass.",
        "Use the displayed defaults or open Runway and tracks and the aircraft or airfield settings to make changes.",
        "Start practice; use manual controls or prepare optional voice input.",
        "Terminate to reveal the track and review."
      ]
    },
    {
      "id": "approach-reference",
      "title": "SRA distance and 3° reference",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "anchor": "approach",
      "match": "\\b(?:arp.*runway|runway.*(?:centre|center|strip|offset)|3 degree|three degree|glide|threshold|sra distances|half mile|0 5 nm|descent (?:guide|altitudes?|profile))\\b",
      "text": "The ARP is the airfield-centre reference for custom range and homing. The default runway is a grey 3 km synthetic training strip slightly beside the ARP, drawn at the configured runway orientation; explicit saved/published geometry takes priority. SRA/final distances start at the selected landing threshold, not the ARP or navigation aid. SRA final marks include 0.5 NM spacing within the last 5 NM. The 3° reference is altitude MSL = field elevation + threshold crossing height + distance NM × 6076.12 × tan(3°), rounded to 10 ft. Set elevation and crossing height before the exercise. The instructor commands descent and assesses the procedure.",
      "questions": [
        "Where are half-mile marks?",
        "What is the 3 degree descent altitude?",
        "Does the aircraft follow the glidepath?",
        "Is ARP the runway centre?",
        "Why is the runway offset from ARP?",
        "Where are SRA distances measured from?"
      ],
      "priority": false,
      "controls": []
    },
    {
      "id": "pressure",
      "title": "QNH, transition altitude and level",
      "topics": [
        "suite",
        "qgh",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "anchor": "approach",
      "match": "\\b(?:qnh|transition altitude|transition level|ta|tl)\\b",
      "text": "Set QNH, transition altitude (TA), transition level (TL), field elevation and threshold crossing height before starting. Both desks receive the briefing references; zero TA/TL means unset. Procedural retains its documented QNH/Standard training conversion. Instructor QGH/SRE/SRA levels are modelled in ft MSL; pressure references do not calculate local minima or trigger automatic pressure changes.",
      "questions": [
        "How do I set QNH?",
        "What are TA and TL?"
      ],
      "priority": false,
      "controls": []
    },
    {
      "id": "individual-voice",
      "title": "Individual radio practice",
      "topics": [
        "qgh",
        "qgh-individual"
      ],
      "anchor": "individual",
      "match": "\\b(?:voice|audio|microphone|ptt|radio|accepted call|command)\\b",
      "text": "Individual QGH provides manual controls and optional local voice input. Press to talk (PTT) is the default: hold PTT, speak one complete call, then release and allow the final words to be recognised. There is no cloud speech fallback. On the QGH opening page, use Voice in the header to open the controls beneath it. In Single and Tactical setup, the Voice button is beside Rehearse a radio call and Test headphones in the Start exercise section. Prepare the local voice resources and check microphone permission before practice. For a short offline rehearsal, select Rehearse a radio call on the setup screen or in Voice settings. Hold PTT to try “turn right heading two six zero”, “report heading” or “report distance”. The panel displays the recognized words and an example readback. Exit rehearsal to send normal commands. Pilot audio starts muted; test and confirm headphones before enabling audible replies. Continuous Listening is optional: finish the call with a natural pause; recognition pauses during pilot replies. Controller PTT takes priority when an interruption is needed. In Tactical, address the intended aircraft, for example Raven Twenty One turn right heading zero six zero. A unique designator can identify one aircraft; use the full callsign if two aircraft share a designator. The Training guide’s searchable Accepted RT calls catalogue is the source for supported commands, prerequisites and effects. Supported Normal QGH heading forms include turn right heading 260 and turn left heading two six zero. Use the catalogue for the supported to/onto forms and number wording. These are deterministic parser variants, not a claim of speech-recognition accuracy. Include an explicit direction for a turn instruction. Negated instructions (including don’t), questions, conversation and ambiguous calls must not command a manoeuvre. Check the accepted acknowledgement and use manual controls if recognition is unclear. Confirm termination in the dialog before ending an exercise. Paired exercises have a separate controller push-to-talk setting. The instructor can enable Automatic pilot in Session.",
      "questions": [
        "Which radio calls work?",
        "How do I enable voice?",
        "Where is Voice on the QGH opening page?",
        "Where is the microphone in Single or Tactical setup?",
        "What is PTT?"
      ],
      "priority": false,
      "controls": ["entryVoiceToggle", "setupVoiceMount", "setupRehearsal"],
      "pointers": [
        "On the QGH opening page, select Voice in the header to open the voice controls.",
        "Press to talk (PTT) is the default; Continuous Listening is optional. Manual controls remain available.",
        "In Single or Tactical setup, find Voice beside Rehearse a radio call and Test headphones. Select Rehearse a radio call to practise before starting.",
        "Pilot replies start muted. Test and confirm headphones before enabling audible replies.",
        "In Tactical, address the intended aircraft; use the full callsign when a designator is shared.",
        "Use the Accepted RT calls catalogue for phrase variants, state requirements and effects.",
        "Check the acknowledgement. Negated, conversational, question or ambiguous input must not move an aircraft.",
        "Parser support does not guarantee speech recognition. Confirm termination in its dialog."
      ]
    },
    {
      "id": "instructor-transmit",
      "title": "Pilot transmissions, position reports and homing",
      "topics": [
        "qgh-instructor",
        "sra"
      ],
      "anchor": "pilot",
      "match": "\\b(?:transmit|transmission|talk|pilot readback|readback|position report|report position|bearing|homing|qdm|qte|df)\\b",
      "text": "Select the aircraft before using its controls. In SRE/vectoring and SRA, Aircraft controls → Position report (or P outside a text field) requests that aircraft’s current pilot bearing and range report. Quick Transmit and clicking the aircraft also request the mode-appropriate transmission. QGH uses Transmit for D/F. The homing indication follows the transmitting aircraft only while its transmission is active, holds the last value for 2 seconds after release, then goes blank. QDM is magnetic homing; QTE is true bearing. This transmission-bound homing and the pilot caption are available in the matching instructor and student workspace. The spoken/captioned position report is a pilot report: it does not replace or refresh the student’s sampled radar plot. SRE/SRA radar returns still update only when the simulated beam crosses the aircraft.",
      "questions": [
        "Does clicking an aircraft transmit?",
        "What does QDM mean?",
        "Where are pilot messages?",
        "Where is Position report in SRA?",
        "How do I request the selected aircraft position in vectoring?",
        "Why does the homing display disappear after a report?"
      ],
      "controls": [
        "transmitDf",
        "reportPosition"
      ],
      "priority": false,
      "intro": "Select the aircraft, then use Position report in SRE/vectoring or SRA. Homing is live during its transmission, holds for 2 seconds after release, then blanks; radar returns remain scan-based.",
      "pointers": [
        "Select the aircraft → Aircraft controls → Position report; P works when no text field is active.",
        "SRE/vectoring and SRA report the selected aircraft’s current bearing and range. QGH uses Transmit for D/F.",
        "Homing: transmitting → live indication → release → 2-second hold → blank.",
        "A pilot position report does not refresh a radar return; the next beam crossing does."
      ]
    },
    {
      "id": "instructor-speed-level",
      "title": "Instructor speed and level",
      "topics": [
        "qgh-instructor",
        "sra"
      ],
      "anchor": "aircraft",
      "match": "\\b(?:speed|altitude|climb|descend|descent|flight level|height|level)\\b",
      "text": "Select the aircraft → More controls. Set speed or target level and command climb/descent. The instructor-led simulator models levels in feet MSL; QNH, TA and TL are shared briefing references. The SRA 3° profile is a guide; the instructor commands descent.",
      "questions": [
        "How do I change altitude?",
        "How do I set speed?"
      ],
      "controls": [],
      "priority": false
    },
    {
      "id": "scope-tools",
      "title": "Scope controls, rings and aircraft labels",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "anchor": "scope",
      "match": "\\b(?:pan|zoom|range rings|ring spacing|scope controls|scope layers|local picture|bearing range ruler|ruler|options dropdown|top controls|controls button|hide controls|show controls|control strip|hud|aircraft labels|selected labels|labels off|aircraft glyph|leader lines)\\b",
      "text": "Drag blank scope to pan. Range or Ctrl + scroll changes the total displayed range; Centre/Home returns to the origin. Options opens secondary display controls and Start/Run collapses them. Under Options, use Ring spacing and Labels beside Range in the scope display settings. Ring spacing chooses a fixed 5 NM or 10 NM interval repeated throughout that total range. The outer range is marked even when it is not an exact multiple of the interval. At a dense scale, fewer distance labels are printed while the rings remain. Instructor aircraft use a common small glyph. Aircraft labels offers Selected (default), All or Off; Off hides text labels, not aircraft glyphs. Selected-aircraft information is placed away from aircraft and connected by leader lines. Controls hides or restores the left floating Aircraft & radio box containing aircraft controls, homing and readbacks; More controls opens the Aircraft controls drawer. Right-side drawers overlay the desktop scope without resizing it; Close or Escape restores focus to the opening control. The phone arrangement is preserved with sideways scroll tracks for long rows. Ring spacing and aircraft-label settings affect this position only. The instructor’s route / area visibility choices are shared with the controller. Display changes do not change aircraft motion or clearances. The Instructor QGH/SRE/SRA student position uses the same workspace arrangement: local display tools above the central instrument, homing and pilot transmissions on the left, and Session/Tools/Help on the right. Its Range, 5/10 NM Ring spacing, Centre, history and labels are local display settings. Student LFA, extended centreline and SRA descent-cue switches can hide only aids the instructor has provided. They cannot enable a withheld aid or expose instructor truth. QGH retains its homing instrument; SRE/SRA retains sampled radar. Student controls cannot issue aircraft manoeuvres or start/pause the instructor exercise.",
      "questions": [
        "How do I pan the scope?",
        "How do I minimise the top controls?",
        "How do I hide or restore the whole control strip?",
        "What does 5 NM ring spacing mean at 60 NM range?",
        "Why are some range-ring numbers hidden?",
        "How do I show only the selected aircraft label?",
        "Can I turn all aircraft labels off?",
        "Why does selected aircraft information move with a leader line?"
      ],
      "controls": [
        "workspace-options-toggle",
        "scope-controls-toggle",
        "ring-spacing",
        "aircraft-labels"
      ],
      "priority": false,
      "pointers": [
        "Pan on blank scope; use Range or Ctrl + scroll to zoom and Centre to reset.",
        "Ring spacing is 5 NM or 10 NM; rings repeat to the selected total range.",
        "Instructor and student share the layout, with local display settings and role-appropriate data.",
        "Student chart switches hide only instructor-provided LFA, centreline or SRA descent cues.",
        "Local display changes do not change aircraft motion, clearances or session authority."
      ]
    },
    {
      "id": "custom-polygons",
      "title": "Draw or enter airspace boundaries and ATS routes",
      "topics": [
        "suite",
        "procedural"
      ],
      "anchor": "airspace",
      "match": "^(?!.*\\b(?:reporting point coordinates|route coordinate labels|route arrows?|route levels?|odd(?: and)? even)\\b).*\\b(?:polygon|draw|drawing|boundary|boundaries|point to point|set save arp|custom airspace|custom lfa|coordinates)\\b",
      "text": "Pause, then Prepare airspace → Draw on chart or Enter coordinates. Select a separate feature: LFA, Prohibited, Restricted, Danger, Control zone or ATS route. A route does not become part of an LFA. Draw on chart first offers Place ARP on preview or Place ARP on radar scope, without coordinate entry. Click or tap points in the preview or choose Draw / edit on radar scope; drag a vertex to adjust it. Delete selected vertex removes that point. Areas need at least three points: Close boundary validates the polygon, then name it, set lower/upper labels and Save boundary. ATS routes need two points: Finish route leaves an open line, then set a route name of at most six letters/numbers, point names, direction and minimum/maximum flight levels before Save route. Enter coordinates is separate: save the geographic ARP first when using latitude/longitude, then enter ordered pairs with the same feature details; local east/north NM is also accepted. Scope aircraft turns, transmissions, panning and exercise shortcuts are isolated during drawing. Use the Routes and areas shortcut to find existing features. Edit opens and focuses the matching editor, and Remove confirms deletion. + New area or + New route begins a separate feature after confirming any discarded draft. Saved referenced routes/fixes cannot be removed while aircraft use them. Save boundary/route applies geometry to both desks; Save or load saves, downloads or imports reusable airspace. Cancel drawing keeps completed unsaved points. Discard unsaved airspace entries restores saved values after confirmation. Back to traffic setup keeps the roster; Create exercise requires drafts to be saved or discarded. Inactive feature edits retain their inactive state. No latitude or longitude is needed for mouse drawing. Discard unsaved airspace entries appears only when drafts exist. The readiness message explains blockers and shows the point count. Close boundary validates the area; then Save boundary applies it. Closing alone does not save. Drag an empty title bar or focus the move symbol and use arrow keys; Home or Reset restores its position.",
      "questions": [
        "How do I draw an LFA polygon?",
        "Can I drag boundary points?",
        "How do I delete a polygon vertex?",
        "Where do I enter prohibited area coordinates?",
        "Why is mouse drawing unavailable?",
        "Where is Set / save ARP?",
        "What does the boundary point count mean?",
        "How do I draw an airspace boundary on the radar scope?",
        "Does Close boundary save the polygon?",
        "Does Cancel drawing keep my points?",
        "Why do aircraft controls stop while drawing a boundary?",
        "How do I move the boundary drawing toolbar?",
        "How do I draw an ATS route?",
        "How do I enter named route coordinates?",
        "What does Finish route do?",
        "How do I name a route after drawing it?",
        "Can I draw without entering coordinates?",
        "Will editing an inactive danger area activate it?",
        "How do I draw a danger or prohibited area separately?",
        "Why is my ATS route closing into a polygon?",
        "How do I edit or remove an existing route?",
        "Where is the plus to add another route?"
      ],
      "controls": [
        "airspace-preparation",
        "custom-arp-form",
        "custom-boundary-form",
        "boundary-sketch",
        "boundary-sketch-canvas",
        "custom-boundary-list",
        "aerodrome-selection",
        "boundary-scope-edit",
        "boundary-vertex-select",
        "boundary-vertex-delete",
        "boundary-scope-delete",
        "prepare-airspace",
        "prepare-published",
        "prepare-custom",
        "prepare-airspace-discard",
        "custom-airspace-discard",
        "prepare-traffic-next",
        "boundary-drawing-status",
        "boundary-go-arp",
        "boundary-scope-tools",
        "boundary-scope-close",
        "airspace-feature-kind",
        "custom-route-form",
        "custom-route-name",
        "custom-route-direction",
        "custom-route-save",
        "custom-route-new",
        "route-drawing-point-names",
        "custom-airspace-features",
        "custom-route-list",
        "drawn-arp-preview",
        "drawn-arp-scope",
        "airspace-feature-choices",
        "custom-boundary-new",
        "custom-route-min-fl",
        "custom-route-max-fl",
        "prepare-existing",
        "airspace-add-area",
        "airspace-add-route"
      ],
      "priority": true,
      "pointers": [
        "Prepare airspace → Draw on chart. Place the ARP by clicking on the chart.",
        "Choose the feature: LFA, ATS route, prohibited, restricted or danger area.",
        "Routes remain open lines; areas close their boundary.",
        "Add the route name, direction and lower/upper levels; Save applies the airspace."
      ]
    },
    {
      "id": "saved-exercises",
      "title": "Save and reuse the same starting exercise",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "anchor": "traffic",
      "match": "^(?!.*\\b(?:saved airspaces?|airspace library|save (?:only )?airspace|load (?:saved )?airspace|reuse airspace|export airspace|import airspace)\\b)(?!.*\\blog ?(?:out|off)\\b).*(?:\\b(?:template|preset|library|import(?:ing)?|restore (?:the |a |my )?(?:current )?progress|export|(?:save|saved|load|reuse) (?:the |a |an |my |this |current |starting |same )?(?:exercise|setup|set up))\\b|^(?!.*\\b(?:boundary|polygon|arp|drawing|draw)\\b).*\\b(?:save|saved|reuse|re use|preset|preload|pre loaded|template|same (?:exercise|setup|set up)|import|export|library|(?:duplicate|rename) (?:selected|(?:(?:a|the|my) )?(?:exercise|setup|template|preset)))\\b)",
      "text": "Prepare the starting setup before Run. Procedural: Prepare airspace → Save or load → Setup type: Complete exercise (aircraft + chart). This shows the full-exercise library; Airspace only (chart) shows the chart-only library instead. The opening setup page contains only starting traffic. Expand Start from a training scenario to see a sample objective and load editable draft traffic without replacing your airspace or current attempt. Choose a record under Load saved exercise and press Load; it restores the saved airspace and original traffic paused at 00:00:00 after replacement confirmation. Replacement uses a confirmation on the same screen; Cancel keeps unsaved entries. The four main actions are Save exercise, Load, Import exercise file and Download file. To save a new setup, choose New exercise / choose a saved exercise, enter Exercise name and select Save exercise. Choosing a stored exercise then Save exercise asks before replacing it. Apply unfinished chart changes and create or load the starting exercise before Save exercise. Save the full starting setup before its first Run or +1 minute. After termination, Review → Download exercise setup exports the captured initial aircraft and starting airspace for future use; Import exercise file stores that download, then Load applies it. Older underway exercises without a captured starting setup offer Download current progress instead. Saved airspace in Save or load stores the chart alone and keeps current traffic when loaded. Download file exports the selected saved setup as a portable JSON backup. Rename or remove a saved exercise is a collapsed group containing only Rename selected and Remove selected. Procedural has no separate Save as new or Duplicate action; choose the blank new-exercise option and a new name to save the current setup as a new record. Review → Current progress file (includes records) exports or restores an attempt rather than a reusable starting setup. Restoring this file confirms replacement, retains its elapsed time and records, and opens it paused; it does not require Create exercise again. Controller admission and Ready still apply before Run; Google Meet and its audio check are optional. Import exercise file adds a stored starting setup; Load applies it. New Procedural traffic and template imports allow up to 20 aircraft. Previously stored device exercises and captured starting-setup archives retain 21–24 aircraft for loading, recovery or download. To move an older exercise with more than 20 aircraft to another device, use Download current progress and Restore a saved scenario; a new starting-template import still has the 20-aircraft limit. Instructor QGH/SRE/SRA: expand Saved exercises under the starting traffic form. The main actions are Save, Import exercise file and Download. Choose an exercise under Saved on this device to fill traffic setup directly; no separate Load button is needed. Import exercise file fills traffic setup and keeps an independent device copy. Create session opens a new exercise. Save updates the selected exercise; choose Current setup · new exercise and enter a new name to save a separate setup. Download exports the selected setup. Rename or remove folds Rename selected and Remove selected away until needed. Traffic setup retains an existing attempt; Return to exercise restores it without applying setup edits. Create session explicitly confirms replacement of the current exercise and PIN. QGH imports create an independent entry with a unique name. Legacy QGH setups above 2 aircraft remain stored and exportable but cannot Load/Import. Restart after review retries the initial roster. Libraries keep starting setups on this browser/device, separate from live attempt recovery; new live sessions have independent PINs/admissions and saved setups contain no room tokens. If another window changes the device library, the list refreshes and the action stops; select the intended exercise again before saving. An unreadable device library is protected from overwrite; download a backup and recover it before replacing saved records. QGH/SRE/SRA Review → Download exercise setup exports the original aircraft and airspace from this attempt, even if you later edited another draft. Import it under Saved exercises to fill traffic setup, then Create session to reuse it. Restart Exercise restores that same original setup to the traffic form. In the paired debrief, choose Compare, Instructor or Controller on the shared replay timeline. Add a decision bookmark to revisit a timestamp. Procedural review shows Controller reports at replay time beside the instructor plot, and Decision bookmarks are included in the replay download.",
      "questions": [
        "How do I reuse an exercise?",
        "Can I test two students on the same setup?",
        "How do I export a saved exercise?",
        "Can I rename a saved exercise?",
        "How do I save the current setup under a new name?",
        "How do I save a QGH setup under a new name?",
        "Where can I load a saved exercise?",
        "Can I Run after importing a current progress file?",
        "How do I restore current progress?",
        "Why does Save say the library changed in another window?",
        "Why is there no Load button in QGH?",
        "How is importing different from a saved exercise?"
      ],
      "controls": [
        "scenario-library",
        "template-name",
        "template-select",
        "template-save",
        "template-load",
        "template-download",
        "template-import",
        "template-rename",
        "prepare-save-load",
        "prepare-save-kind",
        "prepare-exercise-library",
        "template-manage",
        "import",
        "export",
        "qghSavedExercises",
        "savedExercise",
        "savedExerciseName",
        "saveExercisePreset",
        "importExercisePreset",
        "exportExercisePreset",
        "renameExercisePreset",
        "removeExercisePreset"
      ],
      "priority": true
    },
    {
      "id": "student-estimates",
      "title": "Student estimate dots",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "anchor": "scope",
      "match": "\\b(?:estimate|estimated|plotting|manual plot|add (?:a |an )?(?:dot|blip|point)|drag (?:a |the )?dot|dot label|place by coordinates|dot without dragging)\\b",
      "text": "Student position → Your estimate dots. Type a callsign, choose + Add estimate and click/tap the scope to place it. Drag the dot with mouse or touch to update your estimate. For keyboard entry, open Place by coordinates, enter East/west and North/south NM from the scope origin (negative = west/south), then press Enter or Place estimate / Move selected. Choose a dot in the selector to Rename or Delete it; Clear dots removes all after confirmation. Violet dashed dots labelled EST are your own position estimates, not aircraft truth or radar returns. Up to 24 dots stay local to this exercise, student and browser/device; other users and the instructor do not receive them. Shared airspace changes still appear on your scope.",
      "questions": [
        "How do I add a student estimate dot?",
        "Can I drag and rename a dot?",
        "Are estimate dots real aircraft positions?",
        "Can I move a dot without dragging?"
      ],
      "controls": [
        "student-plotting",
        "estimate-callsign",
        "estimate-add",
        "estimate-select",
        "estimate-rename",
        "estimate-delete",
        "estimate-clear",
        "estimate-coordinate-entry",
        "estimate-east",
        "estimate-north",
        "estimate-coordinate-move"
      ],
      "priority": true,
      "intro": "EST dots are your own position estimates. Add a callsign, place a dot and drag it, or use Place by coordinates. These dots stay local and do not move the instructor aircraft."
    },
    {
      "id": "suite-turn",
      "title": "Instructor mouse turns and heading references",
      "topics": [
        "suite"
      ],
      "anchor": "aircraft",
      "match": "^(?!.*\\b(?:aircraft labels|labels off|turn (?:off|on).*labels)\\b).*\\b(?:turn|turning|heading|left|right|mouse click|middle click|centre click)\\b",
      "text": "Instructor scopes: single-click selects the aircraft and transmits; double-left/right starts the corresponding turn. A middle click completes once on release: a click on an aircraft selects and stops it, and a blank-scope click stops the selected aircraft. Release can be outside the scope; dragging or cancelling sends no command. On phones select the aircraft and use the turn arrows and Stop turn. More controls opens target heading and the other aircraft actions. Procedural target-heading controls use Heading °T; Instructor QGH/SRE/SRA controls use Heading °M. Individual QGH keeps its manual Normal/U/S Compass controls.",
      "questions": [
        "How to turn right?",
        "How do I stop a turn with the mouse?"
      ],
      "controls": [],
      "priority": false
    },
    {
      "id": "aircraft-limits",
      "title": "Aircraft limits by exercise",
      "topics": [
        "suite",
        "qgh",
        "qgh-individual",
        "qgh-instructor",
        "sra",
        "procedural"
      ],
      "controls": [],
      "anchor": "traffic",
      "priority": true,
      "match": "\\b(?:how many aircraft|maximum aircraft|aircraft limit|traffic limit|max aircraft|20 aircraft|2 aircraft|24 aircraft)\\b",
      "text": "New Procedural exercises support up to 20 aircraft. New instructor-led QGH sessions allow up to 2 aircraft. SRE/vectoring and SRA retain up to 24 aircraft. Single QGH uses one aircraft; Tactical keeps its existing setup controls. Older stored exercises retain their original traffic for replay and export.",
      "questions": [
        "How many aircraft can I create?",
        "What is the QGH aircraft limit?",
        "Can Procedural use 20 aircraft?"
      ]
    },
    {
      "id": "individual-distance",
      "title": "Request distance explicitly in QGH",
      "topics": [
        "qgh",
        "qgh-individual"
      ],
      "controls": [],
      "anchor": "qgh",
      "priority": true,
      "match": "\\b(?:request distance|report distance|distance report|range readout|range (?:report|display)|transmit.*(?:range|distance)|(?:range|distance).*transmit)\\b",
      "text": "In Single and Tactical QGH, ordinary Transmit for D/F provides a bearing only; it does not reveal aircraft range or heading. Use Request Distance or the supported report distance call when you need the addressed aircraft’s distance. The returned range is a sampled report, like a heading report. It does not update continuously as the aircraft moves. A new exercise clears the report; Tactical selection or control refresh also clears its displayed report. Check the addressed callsign before interpreting the value.",
      "pointers": [
        "Transmit for D/F gives bearing only, without aircraft range or heading.",
        "Use Request Distance / report distance for an explicit addressed-aircraft range report.",
        "The reported value is sampled; it does not track live aircraft distance.",
        "Resetting the exercise clears it. Tactical selection/control refresh also clears the displayed report."
      ],
      "questions": [
        "Why does QGH Transmit no longer show range?",
        "How do I request distance?",
        "Does the QGH range report update continuously?",
        "Why is distance missing from Tactical aircraft tabs?"
      ]
    },
    {
      "id": "instructor-student-scope-zoom",
      "title": "Zoom the instructor and controller scopes",
      "topics": [
        "suite",
        "qgh-instructor",
        "sra"
      ],
      "controls": [
        "scopeRange",
        "instructorZoomIn",
        "instructorZoomOut",
        "radarRange",
        "studentRadarZoomIn",
        "studentRadarZoomOut"
      ],
      "anchor": "scope",
      "match": "\\b(?:zoom|scope range|radar range|mouse wheel|scroll wheel)\\b",
      "text": "In instructor-led exercises, scroll up over the instructor scope to zoom in, or down to zoom out. The SRE/vectoring and SRA controller radar supports the same action. The + and − buttons above each scope remain visible when Options is collapsed. Both methods work while running or paused. Range shows the outer ring distance, from 5 to 100 NM. Lower range means a closer view. Instructor Auto fits the traffic; using zoom selects a manual range. Each desk controls its own view. Zoom keeps the current pan position and changes neither aircraft movement nor the permitted student observations. Use Options → Centre to recenter the scope. On a touch screen use + or −. Ctrl + wheel over the scope also zooms the scope.",
      "questions": [
        "How do I zoom during an exercise?",
        "The student scope will not zoom",
        "Where are the zoom buttons when Options is closed?"
      ],
      "intro": "Scroll up to zoom in and down to zoom out. The +/− buttons stay above the scope while running or paused. Each desk zooms independently.",
      "pointers": [
        "Scroll over the scope, or use + / − above it.",
        "5 NM gives the closest view; 100 NM gives the widest manual view.",
        "Zoom remains available with Options collapsed, during running and paused exercises.",
        "Zoom changes your view only; traffic, exercise time and student data are unchanged."
      ]
    }
  ],
  "tours": [
    {"pages":["instructor-entry", "procedural", "single", "tactical", "student", "instructor"],"selector":"[data-ats-settings-open]","title":"Choose appearance and audio in Settings","entry":"appearance"},
    {"pages":["instructor"],"selector":"#controllerVoiceMode","title":"Choose who handles voice calls","entry":"paired-controller-voice","brief":true},
    {"pages":["procedural"],"selector":"#auto-voice-headings","title":"Choose who handles voice calls","entry":"paired-controller-voice","brief":true},
    {
      "pages": [
        "training-centre"
      ],
      "selector": "#suiteTutorialLaunch",
      "title": "Load the online tutorial",
      "entry": "youtube-tutorial"
    },
    {
      "pages": [
        "training-centre"
      ],
      "selector": "#suiteTutorialChapter",
      "title": "Choose a chapter",
      "entry": "youtube-tutorial"
    },
    {
      "pages": [
        "training-centre"
      ],
      "selector": "#suiteTutorialStop",
      "title": "Stop the video",
      "entry": "youtube-tutorial"
    },
    {
      "pages": [
        "instructor-entry"
      ],
      "selector": "#exerciseConnection",
      "title": "Choose the connection",
      "entry": "connections",
      "brief": true
    },
    {
      "pages": [
        "instructor-entry"
      ],
      "selector": "#openInstructorSetup",
      "title": "Prepare as instructor",
      "entry": "instructor-start",
      "brief": true
    },
    {
      "pages": [
        "instructor-entry"
      ],
      "selector": "#entryJoinForm",
      "title": "Join as controller",
      "entry": "session",
      "brief": true
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#scope-controls-toggle",
      "title": "Hide or restore the control strip",
      "entry": "scope-tools"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#ring-spacing",
      "title": "Choose fixed ring spacing",
      "entry": "scope-tools"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#aircraft-labels",
      "title": "Selected, all or no aircraft labels",
      "entry": "scope-tools"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#clock",
      "title": "Exercise time starts at zero",
      "entry": "exercise-time"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#scopeControlsToggle",
      "title": "Hide or restore the control strip",
      "entry": "scope-tools"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#ringSpacing",
      "title": "Choose fixed ring spacing",
      "entry": "scope-tools"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#truthLabelMode",
      "title": "Selected, all or no aircraft labels",
      "entry": "scope-tools"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#instructorClock",
      "title": "Exercise time starts at zero",
      "entry": "exercise-time"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#session-mode",
      "title": "Choose where you train",
      "entry": "connections"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#instructor-login",
      "title": "Set up starting traffic",
      "entry": "procedural-start"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#student-join",
      "title": "Controller admission",
      "entry": "session"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#traffic-setup",
      "title": "Prepare airspace separately",
      "entry": "public-lfa-samples"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#scope",
      "title": "Scope picture",
      "entry": "turn"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#aircraft-quick-controls",
      "title": "Quick aircraft control",
      "entry": "turn"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#homing",
      "title": "Homing instrument",
      "entry": "transmit"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#aerodrome-form",
      "title": "Preview public base airspace",
      "entry": "public-lfa-samples"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#custom-arp-form",
      "title": "Geographic ARP · save at the local origin",
      "entry": "arp-upload"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#drawn-arp-preview",
      "title": "Place the ARP dot with your mouse",
      "entry": "arp-upload"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#edge-actions",
      "title": "Choose your tools",
      "entry": "instructor-instrument-shelf"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#terminate-quick",
      "title": "Pause or finish",
      "entry": "terminate-exercise"
    },
    {
      "pages": [
        "instructor",
        "student"
      ],
      "selector": "#exerciseConnection",
      "title": "Offline or online",
      "entry": "connections"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#exerciseFamily",
      "title": "QGH, SRE/vectoring or SRA",
      "entry": "instructor-start"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#aircraftRoster",
      "title": "Build your traffic",
      "entry": "instructor-start"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#createSession",
      "title": "Create the room",
      "entry": "session"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#sessionPin",
      "title": "Connect the controller",
      "entry": "session"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#aircraftRosterTabs",
      "title": "Select before commanding",
      "entry": "instructor-turn"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#keyboardCommandInput",
      "title": "Aircraft commands",
      "entry": "instructor-turn"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": ".lifecycle-actions",
      "title": "Run, pause and finish",
      "entry": "terminate-instructor"
    },
    {
      "pages": [
        "student"
      ],
      "selector": "#joinPin",
      "title": "Request admission",
      "entry": "session"
    },
    {
      "pages": [
        "student"
      ],
      "selector": "#studentReady",
      "title": "Signal Ready",
      "entry": "session"
    },
    {
      "pages": [
        "student"
      ],
      "selector": "#qghStudentView",
      "title": "QGH bearings",
      "entry": "transmit"
    },
    {
      "pages": [
        "student"
      ],
      "selector": "#radarStudentView",
      "title": "Surveillance and SRA",
      "entry": "sweep"
    },
    {
      "pages": [
        "single"
      ],
      "selector": "#setup",
      "title": "Set up QGH",
      "entry": "individual-start"
    },
    {
      "pages": [
        "tactical"
      ],
      "selector": "#tSetup",
      "title": "Set up Tactical QGH",
      "entry": "individual-start"
    },
    {
      "pages": [
        "single",
        "tactical"
      ],
      "selector": "#setupVoiceMount .voice-compact-toggle",
      "title": "Voice in the Start exercise section",
      "entry": "individual-voice"
    },
    {
      "pages": [
        "single",
        "tactical"
      ],
      "selector": ".review-toolbar, .tactical-review-toolbar",
      "title": "Review your exercise",
      "entry": "review-controls"
    },
    {
      "pages": [
        "single"
      ],
      "selector": "#runway",
      "title": "Runway and procedure tracks",
      "entry": "individual-start"
    },
    {
      "pages": [
        "single"
      ],
      "selector": "#normal",
      "title": "Normal or U/S Compass",
      "entry": "qgh-turn"
    },
    {
      "pages": [
        "single"
      ],
      "selector": "#startExercise",
      "title": "Run, transmit, then review",
      "entry": "individual-start"
    },
    {
      "pages": [
        "tactical"
      ],
      "selector": "#tRunway",
      "title": "Runway and procedure tracks",
      "entry": "individual-start"
    },
    {
      "pages": [
        "tactical"
      ],
      "selector": "#tProcedureNormal",
      "title": "Normal or U/S Compass",
      "entry": "qgh-turn"
    },
    {
      "pages": [
        "tactical"
      ],
      "selector": "#tStart",
      "title": "Run, transmit, then review",
      "entry": "individual-start"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#prepare-airspace",
      "title": "Draw or enter routes and areas",
      "entry": "custom-polygons"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#prepare-save-load",
      "title": "Save or load · chart only or the full starting exercise",
      "entry": "saved-exercises"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#prepare-save-kind",
      "title": "Setup type · show one library at a time",
      "entry": "saved-exercises"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#import",
      "title": "Restore current progress · resume without creating traffic again",
      "entry": "saved-exercises"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#workspace-options-toggle",
      "title": "Collapse exercise options",
      "entry": "scope-tools"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#workspaceOptionsToggle",
      "title": "Options and scope settings",
      "entry": "scope-tools"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#instructorTools",
      "title": "Session, aircraft and event tools",
      "entry": "instructor-instrument-shelf"
    },
    {
      "pages": [
        "procedural",
        "instructor"
      ],
      "selector": ".ats-phone-scroll-track:not([hidden])",
      "title": "Scroll an overflowing phone row",
      "entry": "instructor-instrument-shelf"
    },
    {
      "pages": [
        "procedural",
        "instructor",
        "student"
      ],
      "selector": ".ats-meeting-panel",
      "title": "Voice and online debrief",
      "entry": "meeting-room"
    },
    {
      "pages": [
        "procedural",
        "instructor",
        "student"
      ],
      "selector": ".ats-meeting-join",
      "title": "Join Meet and share the review",
      "entry": "meeting-debrief"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#savedExercise",
      "title": "Choose a saved setup · fills traffic directly",
      "entry": "saved-exercises"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#setupPanel",
      "title": "Starting traffic with optional preparation folded below",
      "entry": "instructor-start"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#setupEnvironment",
      "title": "Prepare airspace & radar when needed",
      "entry": "instructor-start"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#returnToExercise",
      "title": "Return to the same QGH/SRE/SRA attempt",
      "entry": "instructor-traffic-return"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#instructorHoming",
      "title": "Pilot transmission and D/F",
      "entry": "instructor-transmit",
      "brief": true
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#truthTrailCount",
      "title": "Range-aware history trail",
      "entry": "sweep"
    },
    {
      "pages": [
        "procedural",
        "student"
      ],
      "selector": "#student-plotting",
      "title": "Plot your position estimates",
      "entry": "student-estimates"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#openStartSetup",
      "title": "Complete startup before Start",
      "entry": "meeting-room"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#open-start-setup",
      "title": "Complete startup before Run",
      "entry": "meeting-room"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#boundary-drawing-status",
      "title": "Drawing readiness and point count",
      "entry": "custom-polygons"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#reviewSuiteHome",
      "title": "Return to suite Home after review",
      "entry": "review-controls"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#review-suite-home",
      "title": "Return to suite Home after review",
      "entry": "review-controls"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#review-download-setup",
      "title": "Download starting aircraft and airspace before leaving",
      "entry": "review-controls"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#review-download-progress",
      "title": "Keep this attempt and its records",
      "entry": "review-controls"
    },
    {
      "pages": [
        "instructor",
        "student",
        "procedural"
      ],
      "selector": "#workspaceLogout",
      "title": "Logout with confirmation",
      "entry": "logout-position"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#setup",
      "title": "Starting traffic roster",
      "entry": "roster-mobile"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#traffic-return-exercise",
      "title": "Return to the current scope without replacing traffic",
      "entry": "traffic-return-exercise"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#prepare-airspace-library",
      "title": "Saved airspace · chart only",
      "entry": "saved-airspaces"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#prepare-exercise-library",
      "title": "Saved exercise · starting aircraft and chart",
      "entry": "saved-exercises"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#airspace-feature-kind",
      "title": "Choose area boundary or ATS route",
      "entry": "custom-polygons"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#custom-route-form",
      "title": "Finish route · name, direction, levels and Save",
      "entry": "route-chart-details"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#downloadReviewSetup",
      "title": "Download the original exercise setup",
      "entry": "review-controls"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#airspace-feature-choices",
      "title": "Choose a separate area type or an open ATS route",
      "entry": "custom-polygons"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#airspace-add-route",
      "title": "Add or edit routes and areas",
      "entry": "custom-polygons"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#reportPosition",
      "title": "Selected aircraft position",
      "entry": "instructor-transmit",
      "brief": true
    },
    {
      "pages": [
        "student"
      ],
      "selector": "#studentRadioPanel",
      "title": "Homing and pilot transmissions",
      "entry": "instructor-transmit",
      "brief": true
    },
    {
      "pages": [
        "student"
      ],
      "selector": "#radarRingSpacing",
      "title": "Your scope display",
      "entry": "scope-tools",
      "brief": true
    },
    {
      "pages": [
        "instructor",
        "student"
      ],
      "selector": ".ats-scope-zoom",
      "title": "Zoom your scope",
      "entry": "instructor-student-scope-zoom",
      "brief": true
    }
  ],
  "startHint": {
    "title": "Aircraft mouse controls",
    "text": "Click: select + D/F · Double-left: turn left · Double-right: turn right · Middle: stop turn on release; blank scope stops selected aircraft. A drag or cancelled press sends no command. Phone: select, then use the turn arrows and Stop turn."
  },
  "firstUse": [
    {
      "pages": [
        "procedural"
      ],
      "selector": "#scope",
      "title": "Select and turn",
      "entry": "turn"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#homing",
      "title": "Pilot and homing",
      "entry": "transmit"
    },
    {
      "pages": [
        "procedural"
      ],
      "selector": "#clock-controls",
      "title": "Ready, then Run",
      "entry": "run-pause"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#instructorScope",
      "title": "Select and turn",
      "entry": "instructor-turn"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": "#instructorHoming",
      "title": "Pilot and homing",
      "entry": "instructor-transmit"
    },
    {
      "pages": [
        "instructor"
      ],
      "selector": ".lifecycle-actions",
      "title": "Ready, then Start",
      "entry": "terminate-instructor"
    },
    {
      "pages": [
        "student"
      ],
      "selector": "#readyPanel",
      "title": "Your exercise connection",
      "entry": "connections"
    },
    {
      "pages": [
        "student"
      ],
      "selector": "#studentReady",
      "title": "Signal Ready",
      "entry": "session"
    },
    {
      "pages": [
        "single"
      ],
      "selector": "#setup",
      "title": "Prepare Single QGH",
      "entry": "individual-start"
    },
    {
      "pages": [
        "tactical"
      ],
      "selector": "#tSetup",
      "title": "Prepare Tactical QGH",
      "entry": "individual-start"
    },
    {
      "pages": [
        "instructor",
        "student"
      ],
      "selector": ".ats-scope-zoom",
      "title": "Zoom your scope",
      "entry": "instructor-student-scope-zoom",
      "brief": true
    }
  ]
};
knowledge.saveHelp.sra=knowledge.saveHelp['qgh-instructor'];
for(const step of knowledge.tours) if(step.entry){const entry=knowledge.entries.find(entry=>entry.id===step.entry);step.text=(step.brief?entry?.intro:entry?.text)||entry?.text||"";}
for(const step of knowledge.firstUse) if(step.entry){const entry=knowledge.entries.find(entry=>entry.id===step.entry);step.text=entry?.intro||entry?.text||"";}
if(typeof module === "object" && module.exports) module.exports=knowledge; else root.ATCGuideKnowledge=knowledge;
})(typeof globalThis==="object"?globalThis:this);
