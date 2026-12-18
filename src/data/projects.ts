// ─────────────────────────────────────────────────────────────
// PROJECT CONTENT
// Every project page and gallery exhibit is built from this list.
// To add a project, copy one object, change the slug and text, and
// put its images in public/media/projects/<slug>/. No layout code
// needs to change. Order here = order on the site.
//
// Content revised against the December 2026 technical portfolio,
// WEARLab research slides, latest Torev technical report, and
// FridgeBot final report. Calculated resolution is not measured accuracy.
// ─────────────────────────────────────────────────────────────
import type { Project } from './types';

export const projects: Project[] = [
  // ── 01 ─────────────────────────────────────────────────────
  {
    slug: 'exoskeleton',
    number: '01',
    title: 'Cable-Driven Exoskeleton',
    kicker: 'Rehabilitation robotics · WEARLab',
    period: 'Summer 2026 · 10 weeks',
    context: 'WEARLab, University of Virginia · advised by Prof. Sarah Sun',
    team: 'Research project',
    summary:
      'Developed and evaluated feedback control for a wearable cable-driven elbow exoskeleton, combining sensor feedback, embedded programming, and experimental system identification.',
    overview:
      'This research explored a wearable exoskeleton designed to assist elbow motion during rehabilitation. A cable-driven mechanism transfers motor motion to the arm without placing the actuator directly at the elbow. Inertial measurement units (IMUs) estimate the joint angle, while a Teensy 4.1 executes the feedback controller. The prototype demonstrated controlled motion in one degree of freedom during laboratory testing.',
    heroImage: {
      type: 'image',
      src: 'media/projects/exoskeleton/hero.jpg',
      alt: 'The exoskeleton worn from the side and front, next to a CAD render of the three-motor actuator box',
    },
    visual: 'control-response',
    technologies: ['PI/PID control', 'Motor control', 'IMU sensing', 'System identification', 'MATLAB', 'Embedded systems', 'Mechanical Design'  , 'Rehabilitation robotics'],
    contribution: [
      'Developed and tuned an embedded feedback controller for elbow-angle tracking on the Teensy 4.1.',
      'Collected experimental motor and elbow-angle data and used MATLAB to identify a simplified dynamic model.',
      'Integrated BNO055 IMUs, motor encoders, and DC motor drivers for real-time sensing and actuation.',
      'Evaluated tracking performance and introduced velocity-feedback and direction-change limits to reduce sensitivity to noisy measurements and abrupt commands.',
    ],
    challenge:
      'The main challenge was achieving consistent elbow-angle tracking despite friction, cable routing, sensor noise, and changes in arm position and load. A controller tuned under one set of conditions may behave differently under another, leading to the use of experimental modeling and feedback control.',
    systemDesign: [
      'Hardware: Teensy 4.1, BNO055 IMUs, DRV8871 motor drivers, three 270:1 12 V DC gearmotors with quadrature encoders.',
      'Mechanical architecture: motor-driven spools route cables through flexible tubing to the arm, transferring actuator motion to the elbow.',
    ],
    approach: [
      {
        title: 'Measurement model',
        body: 'Encoder counts estimate spool rotation and cable displacement. A locally linear relationship between cable displacement and elbow angle was fitted from experimental data. This approximation assumes a fixed effective spool radius and is valid only over the tested range.',
        equations: ['ΔL = 2π·r_s·Δc / N_enc      v_c ≈ ΔL/Δt      (N_enc: counts per spool revolution)', 'Δθ ≈ k_θ·ΔL'],
      },
      {
        title: 'Gray-box identification',
        body: 'Experimental tests revealed a motor deadband of approximately 90 PWM counts. A simplified gray-box model represents cable velocity as proportional to the effective motor command outside this deadband. Integrating velocity gives cable displacement, which is related to elbow angle through the identified local geometric gain.',
        equations: ['u_eff = sgn(u)·max(|u| − u_dead, 0),   u_dead ≈ 90 PWM counts', 'G(s) = Θ(s)/U_eff(s) = K_m·k_θ / s'],
      },
      {
        title: 'PI tuning by pole placement',
        body: 'For the simplified integrator model with unity negative feedback, a PI controller produces a second-order closed-loop transfer function. Matching the characteristic polynomial to a desired damping ratio and natural frequency gives initial controller gains for experimental tuning.',
        equations: ['T(s) = (aK_p·s + aK_i) / (s² + aK_p·s + aK_i),   a = K_m·k_θ', 'K_p = 2ζω_n / a      K_i = ω_n² / a'],
      },
      {
        title: 'PI control with velocity feedback',
        body: 'The controller also uses angular-velocity feedback to supplement the PI angle controller. Limiting the velocity-feedback contribution and rapid changes in motor direction helps reduce sensitivity to noisy measurements and abrupt command reversals.',
        equations: ['u_v = K_v·(θ̇_d − θ̇_m)      (subject to configured limits)', 'u = u_PI + u_v'],
      },
    ],
    results: [
      { label: 'Tracking error', value: 'Improved', note: 'Research trials showed reduced mean absolute tracking error after introducing velocity and direction-change limits.' },
      { label: 'Repeated angle tracking', value: 'Demonstrated', note: 'The prototype tracked repeated elbow motion in laboratory trials, with visible response lag.' },
    ],
    lessons: [
      'A single linear model could not fully capture changes in loading, arm position, and gravity. The simplified model also neglected actuator acceleration, response delay, and settling dynamics.',
      'The identification data were collected using a bar-linkage test rig rather than a human subject. Future work includes collecting more data under controlled load conditions, improving IMU filtering, refining the dynamic model, and exploring adaptive control and alternative actuators. These improvements have not yet been validated.',
    ],
    gallery: [
      { type: 'image', src: 'media/projects/exoskeleton/tracking-trace.jpg', alt: 'Plot of desired and measured elbow angle over two minutes of repeated motion', caption: 'Desired vs. measured angle during repeated motion' },
      { type: 'image', src: 'media/projects/exoskeleton/step-response.png', alt: 'Target and measured elbow angle for a 90 degree step', caption: 'Tracking a 90° step: target (red) vs. measured (blue)' },
      { type: 'image', src: 'media/projects/exoskeleton/cable-angle-fit.png', alt: 'Measured elbow angle against cable displacement with a linear fit', caption: 'Identified cable-to-angle relationship' },
      { type: 'image', src: 'media/projects/exoskeleton/testing.jpg', alt: 'Bench testing the exoskeleton in the lab', caption: 'Bench testing' },
    ],
    links: [],
    assetSlots: ['System block diagram', 'Trial video'],
  },

  // ── 02 ─────────────────────────────────────────────────────
  // Source: "3D Magnetic Field Mapping System for Axial Flux Motor
  // Development", ME Design Technical Report, Fall 2026.
  {
    slug: 'torev-field-mapping',
    number: '02',
    title: 'Magnetic Field Mapping System',
    kicker: 'Senior capstone · Torev Motors',
    period: 'Fall 2026',
    context: 'ME senior design, sponsored by Torev Motors · advised by Prof. Gavin Garner',
    team: 'Team of 5 · with I. Henley, A. Wittman, U. Adhikari and N. R. Lau',
    summary:
      'An automated three-axis positioning system for measuring the magnetic field around an axial-flux motor electromagnet, with an emphasis on near-surface measurements and comparison with finite element analysis (FEA).',
    overview:
      'Torev Motors is developing axial-flux motors that use electromagnets in place of conventional permanent magnets. To support experimental comparison with its FEA predictions, our team designed and built a cylindrical-coordinate positioning system that moves a SENIS 3MS1 three-axis teslameter around a stationary electromagnet. The team also developed TeslaMap, a Python application for scan planning, magnetic field acquisition, data storage, and visualization.',
    heroImage: {
      type: 'image',
      src: 'media/projects/torev/hero.jpg',
      alt: 'CAD render of the field mapping system: rotating rail, radial carriage and vertical micrometer stage over a fixed coil',
    },
    visual: 'motor-scan',
    technologies: ['Mechanical design', 'SolidWorks', 'ESP32', 'Stepper motors', 'A4988 / TB6612FNG drivers', 'Inductive proximity sensors', 'Precision positioning', 'Python (TeslaMap)', 'Magnetic field measurement', 'Cylindrical coordinates'],
    contribution: [
      'Developed motor-control commands and homing logic for the rotary, radial, and vertical axes.',
      'Derived actuator conversion equations linking commanded angular and linear displacements to stepper increments and encoder counts, with particular attention to the fine vertical actuator.',
      'Contributed to motion-system design, integration, and experimental evaluation of positioning repeatability using dial-indicator measurements.',
    ],
    challenge:
      'The project targeted 100 µm positioning performance within a $2,000 budget. Near-surface measurement within the first 2 mm above the electromagnet was a priority because field measurements can vary substantially with probe location. Mechanical backlash, structural deflection, alignment, and homing repeatability were important factors in the achievable positioning performance.',
    systemDesign: [
      'The team selected a cylindrical-coordinate architecture (r, θ, z) to match the electromagnet geometry and planned sampling region. A NEMA 23 stepper motor with a 50:1 planetary gearbox rotates the horizontal rail through a nominal 68° sweep. An adjustable V-wheel assembly and curved guide support the outer end of the rail and help maintain alignment.',
      'A NEMA 11 stepper motor drives a lead-screw stage with approximately 214 mm of usable radial travel after limit-switch installation. A modified outside micrometer, driven by a nominal 1000:1 DC gearmotor with an encoder, provides fine vertical motion along a guide rod. The nominal vertical stroke is 50.8 mm.',
      'An ESP32 controls the stepper motors through A4988 drivers and the vertical DC motor through a TB6612FNG driver. SN04 inductive proximity sensors establish homing references and travel limits. The team assembled the electronics on perfboard and designed a corresponding PCB in KiCad.',
    ],
    approach: [
      {
        title: 'Cylindrical coordinates',
        body: 'The rotary and radial axes position the probe in a horizontal plane. Repeating this sampling process at multiple vertical positions produces spatially referenced measurements for reconstructing a three-dimensional magnetic field. The coordinates are referenced to the rotary pivot.',
        equations: ['p(r, θ, z) = [ r·cos θ,  r·sin θ,  z ]ᵀ'],
      },
      {
        title: 'Rotary axis',
        body: 'A stepper motor with a 1.8° full-step angle, quarter-step configuration, and 50:1 reduction provides a nominal angular increment of 0.009°. At a radius of 200 mm, this corresponds to approximately 31 µm of tangential motion. Iterative transmission designs led to the selection of a commercial planetary gearbox. Actual positioning is affected by backlash and structural alignment.',
        equations: ['Δθ = 1.8° / (4 · 50) = 0.009° per step', 'Δs_t = r·Δθ_rad = 200 mm × (0.009π/180) ≈ 31.4 µm'],
      },
      {
        title: 'Radial axis',
        body: 'The radial lead screw requires six motor revolutions per millimeter of travel. With a 200-step motor configured for half-stepping, the theoretical radial increment is approximately 0.417 µm per commanded step.',
        equations: ['Δr = 1 / (6 · 200 · 2) mm ≈ 0.417 µm'],
      },
      {
        title: 'Vertical (Z) axis',
        body: 'Using the updated 28-count-per-motor-revolution encoder specification, a nominal 1000:1 gearbox ratio, and an assumed micrometer lead of 0.5 mm per revolution gives a nominal conversion of about 18 nm per encoder count. This is an ideal encoder-based increment, not demonstrated probe resolution or accuracy. Backlash, alignment, structural deflection, and the actual screw lead must be evaluated experimentally.',
        equations: ['N_z = 28 × 1000 = 28 000 counts/output rev', 'Δz = 0.5 mm / 28 000 ≈ 0.018 µm per count'],
      },
      {
        title: 'Field acquisition (TeslaMap)',
        body: 'TeslaMap communicates with the teslameter and ESP32 over serial connections to coordinate probe movement, record magnetic flux density components, and visualize measurements. Background-field correction can use coil-off subtraction or half the difference between equal and opposite coil-current measurements, assuming a stable background field and an approximately antisymmetric coil response.',
        equations: ['B_coil = B_on − B_off', 'B_coil ≈ (B₊ − B₋) / 2'],
      },
      {
        title: 'Return repeatability test',
        body: 'A dial indicator records a reference position before movement and again after the axis returns. The difference measures return-position error at the indicator contact point, rather than absolute probe-tip positioning accuracy.',
        equations: ['e_i = x_f,i − x_0,i', 'MAE = (1/n)·Σ|e_i|      RMSE = √((1/n)·Σe_i²)'],
      },
    ],
    results: [
      { label: 'Radial return error', value: '26.2 µm MAE', note: 'Maximum error: 48.3 µm; RMSE: 32.2 µm. All three recorded trials met the 100 µm return-position target.' },
      { label: 'Rotary return error', value: '93.1 µm MAE', note: 'Maximum error: 177.8 µm; RMSE: 110.1 µm. Five trials met the 100 µm target; the rotary axis did not consistently meet it.' },
      { label: 'Field acquisition', value: 'Demonstrated', note: 'Three-component magnetic field data were acquired, stored, and visualized in TeslaMap. Full-volume verification remains pending.' },
      { label: 'Z resolution', value: '≈ 18 nm/count (nominal)', note: 'Calculated from nominal gearing, encoder counts, and screw lead. Vertical probe accuracy and repeatability remain unverified.' },
    ],
    status: {
      label: 'Status',
      value: 'The team completed the prototype assembly, integrated motion control, and demonstrated magnetic field acquisition and visualization. Comprehensive probe-tip accuracy, vertical-axis repeatability, full-volume mapping, and quantitative comparison against Torev’s FEA (5% agreement target under matching test conditions) remain to be verified.',
    },
    lessons: [
      'Theoretical actuator increments do not establish positioning accuracy. Backlash, manufacturing tolerances, structural deflection, and assembly alignment affect the actual probe position.',
      'A given angular error produces a larger tangential displacement at larger radii. The rotary mechanism demonstrated higher return-position errors than the radial mechanism in the recorded tests.',
      'Control software can help compensate for repeatable mechanical errors, but reliable physical references and experimentally characterized mechanisms are necessary for precision positioning.',
    ],
    gallery: [
      { type: 'image', src: 'media/projects/torev/field-map.jpg', alt: 'Heat map of measured field magnitude in a horizontal plane above the coil with sample points', caption: 'Measured |B| in a horizontal plane above the coil face (TeslaMap)' },
      { type: 'image', src: 'media/projects/torev/teslamap-gui.jpg', alt: 'TeslaMap application window with scan settings and a 3D view of the coil', caption: 'TeslaMap: scan planning, acquisition and 3D visualization' },
      { type: 'image', src: 'media/projects/torev/design-evolution.jpg', alt: 'CoreXY gantry concept, harmonic-drive rotary concept, and the final cylindrical system', caption: 'Design evolution: CoreXY gantry → harmonic-drive column → final cylindrical system' },
      { type: 'image', src: 'media/projects/torev/vertical-actuator.jpg', alt: 'CAD of the vertical actuator with gearmotor, modified micrometer and guide rod', caption: 'Z actuator: 1000:1 gearmotor driving a modified micrometer' },
      { type: 'image', src: 'media/projects/torev/return-error.png', alt: 'Bar charts of absolute return error per trial for the tangential and radial axes with a 100 µm reference line', caption: 'Return-position error per trial (100 µm target)' },
      { type: 'image', src: 'media/projects/torev/pcb.jpg', alt: 'KiCad PCB layout of the motion control board', caption: 'KiCad PCB layout for the motion controller' },
    ],
    links: [],
    assetSlots: ['Photos of the built system', 'FEA comparison plots'],
  },

  // ── 03 ─────────────────────────────────────────────────────
  {
    slug: 'parr',
    number: '03',
    title: 'PARR',
    kicker: 'Personal Autonomous Robot Receiver',
    period: 'Fall 2026',
    context: 'Autonomous Mobile Robots, University of Virginia',
    team: 'Team of 4 · with I. Guillen, R. Wen and R. Bouallegui',
    summary:
      'An assistive mobile robot prototype that follows a user and responds to hand gestures by traveling to a selected waypoint and returning to its starting position.',
    overview:
      'PARR (Personal Autonomous Robot Receiver) explores hands-free control of an assistive mobile robot for people with limited mobility. Using a TurtleBot 4 and ROS 2 Humble, the team combined camera-based user following, gesture recognition, waypoint control, and LiDAR-based obstacle monitoring. A recognized gesture initiates a waypoint-and-return behavior. Physical item retrieval was outside the demonstrated functionality.',
    heroImage: {
      type: 'image',
      src: 'media/projects/parr/hero.jpg',
      alt: 'The TurtleBot 4 following a person holding a yellow ball in the lab, and a waypoint test',
    },
    visual: 'navigation',
    technologies: ['ROS 2 Humble', 'C++', 'Python', 'OpenCV', 'MediaPipe', 'LiDAR', 'Nav2', 'SLAM', 'Odometry', 'Feedback control'],
    contribution: [
      'Generated and saved an occupancy map of the indoor test environment using SLAM.',
      'Configured and evaluated localization and Nav2 navigation between predefined locations.',
      'Tested map-based navigation separately to isolate localization, planning, and mission-control behavior.',
      'Contributed to subsystem integration and testing of user following, gesture-triggered waypoint travel, and return behavior.',
    ],
    challenge:
      'The goal was to allow a user to direct the robot without a phone or screen while maintaining reliable following and waypoint travel in an indoor environment. Camera placement limited face detection, so the team used a visible handheld marker for more consistent tracking. Obstacle monitoring was included to reduce collision risk.',
    systemDesign: [
      'The TurtleBot 4 platform uses camera and LiDAR data. Python ROS 2 nodes process visual input using OpenCV and MediaPipe, while C++ nodes manage motion control and mission behavior.',
      'A LiDAR-based safety node monitors obstacle distances and filters velocity commands before they are sent to the robot. This provides an additional safety layer but does not guarantee collision-free operation.',
    ],
    approach: [
      {
        title: 'Yellow ball detection',
        body: 'A yellow tennis ball serves as a visual marker. OpenCV converts each image to HSV color space and segments candidate yellow regions. Contour area, circularity, and fill criteria help distinguish the marker from other objects, and an enclosing circle estimates its position and apparent size.',
        equations: ['C = 4πA / P²      (A: contour area, P: perimeter)'],
      },
      {
        title: 'Camera-based distance estimate',
        body: 'Using the known physical diameter of the ball and its apparent diameter in the image, the pinhole camera model estimates distance along the optical axis. Calibration is important because lens effects, detection error, and changes in apparent size affect the estimate.',
        equations: ['d ≈ f_x · D / d_px'],
      },
      {
        title: 'Following controller',
        body: 'A proportional controller uses horizontal image error to turn toward the marker and estimated distance error to regulate forward motion. The velocity commands are limited and passed through obstacle-monitoring logic before reaching the robot.',
        equations: ['e_x = (c_x − x_b) / c_x', 'ω = K_ω · e_x        v = K_v · (d − d_stop)'],
      },
      {
        title: 'Gesture commands and waypoint control',
        body: 'MediaPipe identifies hand landmarks that are classified into predefined gesture commands. When a valid command is detected, the robot records its initial pose and switches from following to waypoint control. A relative goal can be transformed into the odometry frame, and the controller uses distance and heading errors to guide motion toward the goal.',
        equations: [
          '[x_g, y_g] = [x₀, y₀] + R(ψ₀) · [dx, dy]',
          'ρ = √((x_g − x)² + (y_g − y)²)',
          'e_ψ = wrap(atan2(y_g − y, x_g − x) − ψ)',
        ],
      },
    ],
    results: [
      { label: 'Ball following', value: '≈ 1.2 m', note: 'Approximate reliable marker-detection range in the tested setup; not a calibrated distance-accuracy specification.' },
      { label: 'Gesture mission', value: 'Demonstrated', note: 'The gesture-triggered waypoint-and-return behavior was demonstrated, including a three-second dwell.' },
      { label: 'Obstacle monitoring', value: 'Implemented', note: 'LiDAR-based velocity filtering reduced motion or requested a stop when obstacles were detected within configured limits.' },
    ],
    // EDIT ME when Nav2 integration is final.
    status: {
      label: 'Nav2 integration',
      value: 'An indoor map was generated and Nav2 navigation was evaluated separately. Full integration of map-based navigation with the gesture-triggered mission was not completed in the documented demonstration.',
    },
    lessons: [
      'Small variations in the estimated pose can interrupt waypoint dwell logic. Goal tolerances, stable state transitions, and checks for outdated position estimates are important for reliable mission control.',
      'Selecting a recognizable visual marker helped address the limitations of the low-mounted camera and simplified user tracking.',
    ],
    gallery: [
      { type: 'image', src: 'media/projects/parr/ball-detection.jpg', alt: 'Camera frame with the yellow ball detected and circled in green', caption: 'Ball detection in the camera feed' },
    ],
    links: [],
    assetSlots: ['TurtleBot 4 photos', 'ROS 2 node graph', 'RViz screenshots', 'SLAM map', 'Gesture recognition screenshot', 'Demo video (public/media/projects/parr/demo.mp4)'],
  },

  // ── 04 ─────────────────────────────────────────────────────
  {
    slug: 'fridgebot',
    number: '04',
    title: 'FridgeBot V2',
    kicker: 'Autonomous navigation',
    period: 'Fall 2026',
    context: 'Experimental Robotics, University of Virginia',
    team: 'Team of 4 · with L. Kansal, M. Assadi and A. Parkinson',
    summary:
      'A mobile robotics platform integrating LiDAR-based localization, SLAM, waypoint navigation, and camera-guided docking without wheel-encoder feedback.',
    overview:
      'FridgeBot V2 is a four-wheel differential-drive mobile robot developed in ROS 2 Jazzy to map an indoor environment, navigate through waypoints, approach a docking target, and return to its starting position. LiDAR scan matching provides motion estimates in the absence of wheel-encoder odometry. The team assessed subsystem performance and the reliability of the integrated mission through experimental trials.',
    heroImage: {
      type: 'image',
      src: 'media/projects/fridgebot/hero.jpg',
      alt: '3D point-cloud map of a building generated by the robot',
    },
    visual: 'image',
    technologies: ['ROS 2 Jazzy', 'Velodyne LiDAR', 'Intel RealSense', 'ICP odometry', 'RTAB-Map', 'Nav2', 'MATLAB'],
    contribution: [
      'Analyzed recorded ROS 2 data in MATLAB to evaluate waypoint positioning, final resting error, velocity tracking, and overall mission performance.',
      'Distinguished waypoint arrival from final resting position to quantify motion overshoot.',
      'Developed a stopping-distance model incorporating deceleration limits and an experimentally fitted response delay, and derived a proposed distance-dependent speed limit to reduce overshoot.',
    ],
    challenge:
      'The main challenge was maintaining reliable localization and motion control without direct wheel feedback. Uneven surfaces, wheel slip, and interruptions in pose estimation affected navigation, while reliable target detection was required for successful docking and return.',
    systemDesign: [
      'Four-wheel differential-steering chassis with a Velodyne LiDAR, Intel RealSense depth camera and onboard computer.',
      'IMU-assisted point-to-plane ICP estimates motion by registering LiDAR scans against a local map. RTAB-Map provides SLAM and loop closure, Nav2 handles waypoint navigation, camera-based perception estimates the docking target, and a mission coordinator switches between navigation and docking behaviors.',
    ],
    approach: [
      {
        title: 'Differential-drive kinematics',
        body: 'An ideal differential-drive model relates left- and right-side linear velocities to the body’s forward velocity and yaw rate. This model assumes ideal rolling and is an approximation for a four-wheel skid-steering chassis. LiDAR-based odometry was used because wheel-encoder feedback was unavailable.',
        equations: ['v = (v_R + v_L)/2      ω = (v_R − v_L)/b', 'ẋ = v·cos ψ   ẏ = v·sin ψ   ψ̇ = ω'],
      },
      {
        title: 'ICP odometry',
        body: 'Point-to-plane iterative closest point (ICP) estimates the rigid transformation that aligns a LiDAR scan with the local map by minimizing residuals along the corresponding surface normals.',
        equations: ['(R*, t*) = argmin Σ [ nᵢᵀ (R·pᵢ + t − qᵢ) ]²'],
      },
      {
        title: 'Stopping-distance model',
        body: 'The robot sometimes entered the goal region but continued moving due to the velocity smoother’s deceleration limit. At the tested forward speed of 0.55 m/s and deceleration of 0.15 m/s², ideal braking distance is approximately 1.01 m. Incorporating a fitted response delay of 0.68 s increases the predicted stopping distance to approximately 1.38 m. The model achieved a 0.13 m RMS fitting error across 27 recorded navigation legs. The resulting speed-limit equation is a proposed improvement, not a validated controller.',
        equations: ['d_s = v·τ + v²/(2a)', 'v_max(d) = a·( √(τ² + 2d/a) − τ )'],
      },
    ],
    results: [
      { label: 'Intermediate waypoints', value: '23 / 24', note: '95.8% of attempted intermediate waypoints reached; 28 of 29 total navigation legs completed.' },
      { label: 'Mean waypoint error', value: '16.8 / 16.1 cm', note: 'Mean outbound and return waypoint errors calculated from the robot’s estimated pose, not independent ground truth.' },
      { label: 'Home return', value: '2 / 3 runs', note: 'Mean estimated home-position error of 16.0 cm across the two successful returns.' },
      { label: 'Integrated docking', value: '0 / 3', note: 'None of the three integrated docking attempts succeeded because the target was not detected. Five separate physical docking measurements achieved a mean distance of 14.88 cm against a 15 cm target, with 4.79 cm distance RMSE.' },
    ],
    lessons: [
      'Successful waypoint navigation alone does not establish end-to-end mission reliability. Localization, target detection, docking, and stopping behavior must be evaluated together.',
      'Navigation errors were calculated from the robot’s localization estimates. Independent physical reference measurements and repeated controlled trials would strengthen validation of absolute navigation accuracy.',
    ],
    gallery: [
      { type: 'image', src: 'media/projects/fridgebot/mission-runs.jpg', alt: 'Three full-system runs plotted over occupancy maps', caption: 'Three full runs: two reached home, the third aborted on a localization issue' },
      { type: 'image', src: 'media/projects/fridgebot/chassis.jpg', alt: 'Underside of the chassis showing gear motors and motor driver', caption: 'Chassis and drivetrain' },
      { type: 'image', src: 'media/projects/fridgebot/docking.jpg', alt: 'Bar charts of final docking distance and orientation over five trials', caption: 'Docking distance and orientation across five isolated trials' },
    ],
    links: [],
    assetSlots: ['Robot photo', 'System architecture diagram', 'Docking video'],
  },
];

export function getProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}
