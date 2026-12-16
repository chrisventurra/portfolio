// ─────────────────────────────────────────────────────────────
// PROJECT CONTENT
// Every project page and gallery exhibit is built from this list.
// To add a project, copy one object, change the slug and text, and
// put its images in public/media/projects/<slug>/. No layout code
// needs to change. Order here = order on the site.
//
// All facts below come from Chris's technical portfolio report
// (December 2026) and the exoskeleton research slides.
// ─────────────────────────────────────────────────────────────
import type { Project } from './types';

export const projects: Project[] = [
  // ── 01 ─────────────────────────────────────────────────────
  {
    slug: 'exoskeleton',
    number: '01',
    title: 'Exoskeleton Control Research',
    kicker: 'Rehabilitation robotics · WEARLab',
    period: 'Summer 2026 · 10 weeks',
    context: 'WEARLab, University of Virginia · advised by Professor Sun',
    team: 'Research project',
    summary:
      'Feedback control and system identification for a wearable, cable-driven elbow exoskeleton that tracks a desired bending motion using IMU feedback.',
    overview:
      'A wearable one-degree-of-freedom elbow exoskeleton for rehabilitation. Motors in a back-mounted box wind cables that run to cuffs on the arm, so no heavy actuator sits at the joint. IMUs measure the elbow angle and a Teensy 4.1 closes the loop.',
    heroImage: {
      type: 'image',
      src: 'media/projects/exoskeleton/hero.jpg',
      alt: 'The exoskeleton worn from the side and front, next to a CAD render of the three-motor actuator box',
    },
    visual: 'control-response',
    technologies: ['PID control', 'Motor control', 'IMU sensing', 'System identification', 'MATLAB', 'Embedded systems', 'Cable-driven actuation', 'Rehabilitation robotics'],
    contribution: [
      'Developed and tuned the feedback controller on the Teensy 4.1.',
      'Collected motor and angle data and modeled the motor response in MATLAB.',
      'Worked with BNO055 IMUs, DC gearmotors with quadrature encoders, and PWM motor drivers.',
      'Tested the effect of direction changes and noisy velocity measurements, and added limits to handle them.',
    ],
    challenge:
      'Rehab devices tend to be bulky, mechanically complex and hard to make portable. Cable drive moves the motor off the joint, but friction, cable routing, arm position and changing human loads all change how a motor command moves the arm. Hand-tuned gains worked for one person and not the next.',
    systemDesign: [
      'Hardware: Teensy 4.1, BNO055 IMUs, DRV8871 motor drivers, three 270:1 12 V DC gearmotors with quadrature encoders.',
      'Mechanical: spools wind cable that runs through plastic tubing to cuffs on the upper arm and forearm.',
    ],
    approach: [
      {
        title: 'Measurement model',
        body: 'Encoder counts give spool rotation and cable travel. Near one arm position, cable travel maps almost linearly to elbow angle, though that factor changes as the arm moves.',
        equations: ['ΔL = 2π·r_s·Δc / N_enc      v_c ≈ ΔL/Δt', 'Δθ ≈ k_θ·ΔL'],
      },
      {
        title: 'Gray-box identification',
        body: 'Small PWM commands did not move the motor at all, so the model removes a deadband of about 90 PWM counts. With a constant motor gain, cable velocity integrates into displacement, giving an integrator plant.',
        equations: ['u_eff = u − u_dead,   u_dead ≈ 90 PWM', 'G(s) = Θ(s)/U_eff(s) = K_m·k_θ / s'],
      },
      {
        title: 'PI tuning by pole placement',
        body: 'Closing a PI loop around the integrator plant gives a second-order system. Matching its denominator to a target damping and natural frequency gives starting gains, which still have to be tested on hardware.',
        equations: ['T(s) = (aK_p·s + aK_i) / (s² + aK_p·s + aK_i),   a = K_m·k_θ', 'K_p = 2ζω_n / a      K_i = ω_n² / a'],
      },
      {
        title: 'PI + velocity feedback',
        body: 'The final controller adds an inner velocity loop. Clamping the velocity command stopped it overreacting to noisy readings, and limiting fast direction changes stopped PWM from slamming between positive and negative.',
        equations: ['u_v = K_v·(θ̇_d − θ̇_m),   −1.5 ≤ u_v ≤ 1.5', 'u = u_PI + u_v'],
      },
    ],
    results: [
      { label: 'Tracking MAE', value: '1.52° → 1.37°', note: 'Before / after velocity and direction-change limits (research slides).' },
      { label: 'Repeated motion', value: 'Tracked with lag', note: 'Arm followed the desired repeated motion with some delay.' },
    ],
    lessons: [
      'One linear G(s) cannot describe the whole system: gravity and arm position change the plant, and the model ignored motor acceleration, delay and settling.',
      'The identification data came from a bar-linkage test rig, not a person, and there was not enough of it. Next: more data, better IMU filtering (Kalman filter), BLDC motors, and adaptive control.',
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
  {
    slug: 'torev-field-mapping',
    number: '02',
    title: 'Magnetic Field Mapping System',
    kicker: 'Senior capstone · Torev Motors',
    period: 'Fall 2026',
    context: 'ME senior design, sponsored by Torev Motors',
    team: 'Team of 5 · with I. Henley, A. Wittman, U. Adhikari and N. R. Lau',
    summary:
      'An automated positioner that moves a three-axis probe around an axial-flux motor coil in cylindrical coordinates, so the measured field can be compared with the sponsor’s simulations.',
    overview:
      'Torev Motors builds axial-flux motors that use electromagnets instead of permanent magnets, and predicts the field around each coil with finite element analysis. Our system holds the coil fixed and moves a three-axis teslameter probe through (r, θ, z) to measure the real field at known positions, especially within the first 2 mm above the coil.',
    heroImage: {
      type: 'image',
      src: 'media/projects/torev/hero.jpg',
      alt: 'CAD render of the mapping system: rotating rail, radial carriage and vertical micrometer stage over a fixed coil',
    },
    visual: 'motor-scan',
    technologies: ['Mechanical design', 'Embedded control', 'Stepper motors', 'Motor drivers', 'Teensy', 'ESP32', 'Linear motion', 'Rotational motion', 'Precision positioning', 'Magnetic field measurement', 'Cylindrical coordinates'],
    contribution: [
      'Motor control and automatic homing for the motion axes.',
      'Derived the relationships that turn desired distances and angles into motor commands for each axis, especially the fine Z axis.',
      'Worked on the method for controlling and testing the motion axes.',
    ],
    challenge:
      'Measure a magnetic field at known points around a coil, with a 100 µm positioning goal, on a student budget. The hard part is that nominal step size says little about real accuracy: backlash, flexible printed parts and homing all add error, and angular error grows with radius.',
    systemDesign: [
      'Angular axis: NEMA 23 stepper with a 50:1 gearbox, 68° sweep. Radial axis: NEMA 11 stepper on a lead screw, 235 mm of travel. Vertical axis: 1000:1 geared DC motor turning a micrometer.',
      'Inductive proximity sensors give each axis a home reference. A three-axis SENIS teslameter measures Bx, By and Bz, and a GUI runs motion and data collection. The full prototype cost about $570.',
    ],
    approach: [
      {
        title: 'Cylindrical coordinates',
        body: 'The probe moves in (r, θ, z): radial position, rail rotation and probe height.',
        equations: ['p(r, θ, z) = [ r·cos θ,  r·sin θ,  z ]ᵀ'],
      },
      {
        title: 'Rotational axis',
        body: 'At 0.009° per step, one step moves the probe about 31 µm along its arc at a 200 mm radius. The reported 1.4° of backlash is far larger than one step.',
        equations: ['Δθ = 2π·n_θ / (G_θ·N_θ),   G_θ = 50', 'Δs_t = r·Δθ = 200 mm × 0.009° ≈ 31.4 µm'],
      },
      {
        title: 'Radial axis',
        body: 'Six screw turns per millimeter gives a lead of 1/6 mm per revolution, about 0.42 µm per step.',
        equations: ['Δr = p_r · n_r / N_r,   p_r = 1/6 mm/rev', 'Δr_step = (1/6) / 400 mm ≈ 0.42 µm'],
      },
      {
        title: 'Vertical (Z) axis',
        body: 'The encoder gives 7 counts per motor turn through a 1000:1 gearbox, on a 0.5 mm micrometer lead. That is about 71 nm of nominal travel per count, so a 100 µm move is 1400 counts. This is a nominal value, not measured accuracy.',
        equations: ['N_z = 7 × 1000 = 7000 counts/rev', 'Δz = 0.5 · Δc / 7000 mm'],
      },
      {
        title: 'Return repeatability test',
        body: 'A dial indicator records the axis position, the axis drives away and returns, and the difference is the return error. Mean absolute error and RMSE summarize the plotted trials.',
        equations: ['e_i = x_f,i − x_0,i', 'MAE = (1/n)·Σ|e_i|      RMSE = √((1/n)·Σe_i²)'],
      },
    ],
    results: [
      { label: 'Radial return MAE', value: '26.2 µm', note: '3 plotted trials, all ≤ 100 µm.' },
      { label: 'Tangential return MAE', value: '93.1 µm', note: '9 plotted trials, 5 of 9 ≤ 100 µm, all ≤ 200 µm.' },
      { label: 'Demonstrated', value: 'Motion · homing · GUI', note: 'Plus field acquisition at low coil voltage.' },
      { label: 'Prototype cost', value: '≈ $570' },
    ],
    status: {
      label: 'Status',
      value: 'A complete 3D field scan and the comparison against the sponsor’s FEA are still in progress. Statistics use only the trials visible in the final presentation plots.',
    },
    lessons: [
      'Step size is not accuracy. The rotary axis moves in 31 µm steps on paper, but 1.4° of backlash at a 200 mm radius could mean millimeters at the probe.',
      'The same angular error matters more farther from the pivot, which is why the rotary axis struggled more than the radial one.',
      'Return repeatability is not the same as absolute position accuracy across the whole scan volume.',
    ],
    gallery: [
      { type: 'image', src: 'media/projects/torev/return-error.png', alt: 'Bar charts of absolute return error per trial for the tangential and radial axes with a 100 µm reference line', caption: 'Absolute return error per trial (orange bars exceed the 100 µm reference)' },
      { type: 'image', src: 'media/projects/torev/test-setup.jpg', alt: 'Dial indicator against the radial carriage, and CAD of the motorized micrometer stage', caption: 'Dial-indicator return test and the motorized micrometer Z stage' },
    ],
    links: [],
    assetSlots: ['Photos of the built system', 'Measured field plots'],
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
      'A TurtleBot 4 that follows its user, reads hand gestures, and drives to a chosen waypoint and back, built to help people with limited mobility retrieve household items.',
    overview:
      'PARR (Personal Autonomous Robot Receiver) combines camera-based following, hand-gesture commands and LiDAR safety supervision on a TurtleBot 4 running ROS 2. The robot follows a marker the user carries, and when the user signals with one or two fingers it records its pose, drives to the selected waypoint, holds, and returns.',
    heroImage: {
      type: 'image',
      src: 'media/projects/parr/hero.jpg',
      alt: 'The TurtleBot 4 following a person holding a yellow ball in the lab, and a waypoint test',
    },
    visual: 'navigation',
    technologies: ['ROS 2', 'C++', 'Python', 'OpenCV', 'MediaPipe', 'LiDAR', 'Nav2', 'SLAM', 'Odometry', 'Feedback control'],
    contribution: [
      'Built and saved an indoor map of the test space (SLAM).',
      'Worked on localization and on Nav2 navigation between predefined locations.',
      'Tested map-based navigation separately from the gesture mission so each could be debugged on its own.',
      'Helped integrate the subsystems into the full follow → gesture → waypoint → return mission.',
    ],
    challenge:
      'The robot has to find and follow one specific person, understand a simple command without a phone or screen, drive somewhere useful, and come back, all while never driving into people or furniture. The camera sits low on the base, which made face tracking unreliable from the start.',
    systemDesign: [
      'A TurtleBot 4 base carries an OAK-D camera and a LiDAR. Python ROS 2 nodes handle perception with OpenCV and MediaPipe. C++ nodes run the mission logic and velocity control.',
      'Every velocity command passes through a LiDAR safety layer before it reaches the base, so perception or mission bugs cannot override collision checks.',
    ],
    approach: [
      {
        title: 'Yellow ball detection',
        body: 'The user carries a yellow tennis ball as a marker. Each frame is converted to HSV, yellow regions are thresholded, and small noise is removed. A contour counts as the ball only if it passes area, circularity and fill checks. The smallest enclosing circle gives the ball center and radius.',
        equations: ['C = 4πA / P²        (1 for a perfect circle)', 'area ≥ 40 px²   ·   C ≥ 0.60   ·   fill ≥ 0.62'],
      },
      {
        title: 'Camera-based distance estimate',
        body: 'With a known ball diameter D, the pinhole camera model relates apparent size to distance. Small pixel errors grow with range, so the estimate needs calibration before it can be trusted far away.',
        equations: ['d ≈ f_x · D / d_px'],
      },
      {
        title: 'Following controller',
        body: 'A proportional controller turns toward the ball and regulates following distance. Forward speed drops when the ball is far from image center, and speed limits and safety checks are applied after the controller.',
        equations: ['e_x = (c_x − x_b) / c_x', 'ω = K_ω · e_x        v = K_v · (d − d_stop)'],
      },
      {
        title: 'Gesture commands and waypoint control',
        body: 'MediaPipe hand landmarks detect one or two fingers pointing down (waypoint 1 or 2). Three matching confident frames are required. The robot saves its pose, stops following, transforms the waypoint offset into the odometry frame, and drives to it using distance and heading error.',
        equations: [
          '[x_g, y_g] = [x₀, y₀] + R(ψ₀) · [dx, dy]',
          'ρ = √((x_g − x)² + (y_g − y)²)',
          'e_ψ = wrap(atan2(y_g − y, x_g − x) − ψ)',
        ],
      },
    ],
    results: [
      { label: 'Ball following', value: '≈ 1.2 m', note: 'Detectable range in the tested setup.' },
      { label: 'Gesture mission', value: 'Demonstrated', note: 'Waypoint reached, 3 s hold, return.' },
      { label: 'Safety: slow', value: '0.70 m', note: 'Forward speed reduced for obstacles ahead.' },
      { label: 'Safety: stop', value: '0.40 m', note: 'Stop for obstacles in any direction.' },
    ],
    // EDIT ME when Nav2 integration is final.
    status: {
      label: 'Nav2 integration',
      value: 'Map saved and Nav2 tested separately. Connecting map-based navigation to the full gesture mission is still in progress.',
    },
    lessons: [
      'Small odometry jitter kept resetting the three-second hold timer at the waypoint, so the robot never left. Allowing a small tolerance fixed it; it still needs a check for stale data.',
      'Choosing a robust marker (a yellow ball) beat fighting a bad camera angle for face tracking.',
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
      'A LiDAR-based mobile robot that maps an unknown space, drives to a docking target and returns home, estimating its own motion without wheel encoders.',
    overview:
      'FridgeBot V2 is a four-wheel differential-drive robot running ROS 2 Jazzy. Its mission is to map an unknown environment, navigate to a docking target, approach it, and return to its starting position. With no wheel encoders available, motion is estimated by LiDAR scan matching.',
    heroImage: {
      type: 'image',
      src: 'media/projects/fridgebot/hero.jpg',
      alt: '3D point-cloud map of a building generated by the robot',
    },
    visual: 'image',
    technologies: ['ROS 2 Jazzy', 'Velodyne LiDAR', 'Intel RealSense', 'ICP odometry', 'RTAB-Map', 'Nav2', 'MATLAB'],
    contribution: [
      'Analyzed ROS 2 logs in MATLAB: waypoint errors, final resting positions, velocity tracking and full missions.',
      'Compared where the robot first reached each waypoint with where it finally stopped.',
      'Built the stopping-distance model that explained the overshoot, and derived a distance-based speed limit from it.',
    ],
    challenge:
      'Navigate reliably with no wheel odometry, on uneven floors where wheels slip, then finish a multi-stage mission: reach waypoints, find and dock with a target, and come home. Each stage depends on the ones before it.',
    systemDesign: [
      'Four-wheel differential-steering chassis with a Velodyne LiDAR, Intel RealSense depth camera and onboard computer.',
      'Point-to-plane ICP (IMU-assisted) estimates motion from LiDAR, RTAB-Map handles SLAM and loop closure, Nav2 drives between waypoints, the camera detects the dock, and a mission coordinator switches behaviors.',
    ],
    approach: [
      {
        title: 'Differential-drive kinematics',
        body: 'The ideal no-slip model relates left and right group velocities to body motion. Slip on real floors is why LiDAR registration replaced wheel odometry.',
        equations: ['v = (v_R + v_L)/2      ω = (v_R − v_L)/b', 'ẋ = v·cos ψ   ẏ = v·sin ψ   ψ̇ = ω'],
      },
      {
        title: 'ICP odometry',
        body: 'Point-to-plane ICP finds the rotation and translation that best align each scan with the map, using distance along the surface normal.',
        equations: ['(R*, t*) = argmin Σ [ nᵢᵀ (R·pᵢ + t − qᵢ) ]²'],
      },
      {
        title: 'Stopping-distance model',
        body: 'The robot often entered the goal region and kept rolling. Braking alone at 0.55 m/s and 0.15 m/s² takes about 1.01 m. Adding a fitted 0.68 s response delay gives about 1.38 m, which matched 27 logged legs within 0.13 m RMS.',
        equations: ['d_s = v·τ + v²/(2a)', 'v_max(d) = a·( √(τ² + 2d/a) − τ )'],
      },
    ],
    results: [
      { label: 'Intermediate waypoints', value: '23 / 24', note: '95.8%; 28 of 29 navigation legs completed.' },
      { label: 'Mean waypoint error', value: '16.8 / 16.1 cm', note: 'Outbound / return, from the robot’s own pose estimate.' },
      { label: 'Home return', value: '2 / 3 runs', note: 'Mean estimated home error 16.0 cm.' },
      { label: 'Integrated docking', value: '0 / 3', note: 'Isolated docking: 14.88 cm mean vs. 15 cm target, 4.79 cm RMSE.' },
    ],
    lessons: [
      'Reaching individual waypoints does not mean the mission works. Localization, target detection and stopping behavior have to be tested together.',
      'Errors here come from the robot’s own estimate; independent ground truth would make the results stronger.',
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