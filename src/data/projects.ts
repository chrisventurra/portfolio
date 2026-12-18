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
        equations: ['\\Delta L = \\frac{2\\pi r_s \\, \\Delta c}{N_{\\mathrm{enc}}} \\qquad v_c \\approx \\frac{\\Delta L}{\\Delta t}', '\\Delta\\theta \\approx k_\\theta \\, \\Delta L'],
      },
      {
        title: 'Gray-box identification',
        body: 'Small PWM commands did not move the motor at all, so the model removes a deadband of about 90 PWM counts. With a constant motor gain, cable velocity integrates into displacement, giving an integrator plant.',
        equations: ['u_{\\mathrm{eff}} = u - u_{\\mathrm{dead}}, \\qquad u_{\\mathrm{dead}} \\approx 90 \\text{ PWM}', 'G(s) = \\frac{\\Theta(s)}{U_{\\mathrm{eff}}(s)} = \\frac{K_m k_\\theta}{s}'],
      },
      {
        title: 'PI tuning by pole placement',
        body: 'Closing a PI loop around the integrator plant gives a second-order system. Matching its denominator to a target damping and natural frequency gives starting gains, which still have to be tested on hardware.',
        equations: ['T(s) = \\frac{a K_p s + a K_i}{s^2 + a K_p s + a K_i}, \\qquad a = K_m k_\\theta', 'K_p = \\frac{2 \\zeta \\omega_n}{a} \\qquad K_i = \\frac{\\omega_n^2}{a}'],
      },
      {
        title: 'PI + velocity feedback',
        body: 'The final controller adds an inner velocity loop. Clamping the velocity command stopped it overreacting to noisy readings, and limiting fast direction changes stopped PWM from slamming between positive and negative.',
        equations: ['u_v = K_v \\left( \\dot{\\theta}_d - \\dot{\\theta}_m \\right), \\qquad -1.5 \\le u_v \\le 1.5', 'u = u_{\\mathrm{PI}} + u_v'],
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
      { type: 'video', src: 'media/projects/exoskeleton/lab-trial.mp4', poster: 'media/projects/exoskeleton/lab-trial-poster.jpg', alt: 'Chris wearing the cable-driven elbow exoskeleton, bending and extending the elbow while holding a bottle', caption: 'Lab trial: repeated elbow flexion while wearing the exoskeleton' },
    ],
    links: [],
    assetSlots: ['System block diagram'],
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
      'An automated rig that moves a three-axis teslameter around an axial-flux motor electromagnet in cylindrical coordinates, so measured fields can be compared with the sponsor’s FEA, especially in the first 2 mm above the coil.',
    overview:
      'Torev Motors builds axial-flux motors that use an array of electromagnets instead of permanent magnets, and predicts each coil’s field with finite element analysis. They had no way to measure the real field around a physical prototype. Our team designed, built and demonstrated a three-axis positioning system that carries a SENIS 3MS1 teslameter around a stationary electromagnet, plus TeslaMap, a Python application that runs the scan, logs B-field vectors at each point, and visualizes the field.',
    heroImage: {
      type: 'image',
      src: 'media/projects/torev/hero.jpg',
      alt: 'CAD render of the field mapping system: rotating rail, radial carriage and vertical micrometer stage over a fixed coil',
    },
    visual: 'motor-scan',
    technologies: ['Mechanical design', 'SolidWorks', 'ESP32', 'Stepper motors', 'A4988 / TB6612FNG drivers', 'Inductive proximity sensors', 'Precision positioning', 'Python (TeslaMap)', 'Magnetic field measurement', 'Cylindrical coordinates'],
    contribution: [
      'Motor control and automatic homing for the motion axes.',
      'Derived the relationships that turn desired distances and angles into motor commands for each axis, especially the fine Z axis.',
      'Worked on the method for controlling and testing the motion axes.',
    ],
    challenge:
      'Position a probe at known points around a coil to a 100 µm target, set by our faculty advisor, on a $2,000 budget built largely from 3D-printed PLA. The hardest region is the first 2 mm above the coil face, where the field is strongest and changes fastest, so small height errors change the reading. Backlash, flexible printed parts and homing all add error, and angular error grows with radius.',
    systemDesign: [
      'A cylindrical (r, θ, z) design replaced an early CoreXY gantry: it matched the geometry of Torev’s motor and FEA and avoided belt compliance. A NEMA 23 stepper with a 50:1 planetary gearbox sweeps the rail through 68°; a V-wheel with eccentric nuts rides a curved guide to support the rail’s outer end and level it (to 0.0° on a digital level).',
      'A NEMA 11 stepper drives a lead-screw stage for 214 mm of radial travel between limit switches. For Z, a precision outside micrometer was stripped of its frame and driven by a 1000:1 gearmotor with an encoder, giving a 50.8 mm stroke along a hardened guide rod.',
      'An ESP32 runs the axes through A4988 stepper drivers (¼-step rotary, ½-step radial) and a TB6612FNG DC motor driver, with SN04 inductive proximity sensors for homing and limits, on 20 V, 11.5 V and 5 V rails from buck converters. The circuit was built on perfboard with a matching KiCad PCB designed.',
    ],
    approach: [
      {
        title: 'Cylindrical-coordinate positioning',
        body: 'The rotary and radial axes control the horizontal probe position, while the vertical axis controls its height. The coordinate origin is at the rotary pivot, r is the distance from that pivot, θ is the rail angle, and z is the vertical coordinate. The ideal forward-kinematic model converts those three coordinates into Cartesian position. A measured or calibrated coordinate transformation from the pivot frame to the electromagnet frame is needed for point-by-point comparison with the simulation.',
        equations: [
          'x = r \\cos\\theta, \\qquad y = r \\sin\\theta',
          'p(r, \\theta, z) = \\begin{bmatrix} x \\\\ y \\\\ z \\end{bmatrix} = \\begin{bmatrix} r \\cos\\theta \\\\ r \\sin\\theta \\\\ z \\end{bmatrix}',
        ],
      },
      {
        title: 'Rotary axis',
        body: 'A 1.8° motor at ¼-stepping through a 50:1 gearbox gives 0.009° per step, about 31 µm along the arc at a 200 mm radius. The design went through a TPU harmonic drive (too compliant) and a printed cycloidal drive (binding) before a commercial planetary gearbox; a keyed hub, a preload spring and one-direction angular indexing reduce the remaining backlash.',
        equations: ['\\Delta\\theta = \\frac{1.8\\circ}{4 \\cdot 50} = 0.009\\circ \\text{ per step}', '\\Delta s_t = r \\, \\Delta\\theta \\approx 200 \\text{ mm} \\times 0.009\\circ \\approx 31 \\text{ µm}'],
      },
      {
        title: 'Radial axis',
        body: 'The lead screw needs six motor turns per millimeter; with half-stepping that is about 0.42 µm per step.',
        equations: ['\\Delta r = \\frac{1}{6 \\cdot 200 \\cdot 2} \\text{ mm} \\approx 0.417 \\text{ µm}'],
      },
      {
        title: 'Vertical (Z) axis',
        body: 'The 28 CPR encoder through the 1000:1 gearbox gives 28,000 counts per output turn, on a 0.5 mm micrometer lead: about 18 nm per count. This is a theoretical resolution; backlash, alignment and PLA compliance limit real accuracy, and a bent gearmotor shaft that caused ~1.3 mm of probe wobble had to be replaced.',
        equations: ['N_z = 28 \\times 1000 = 28\\,000 \\text{ counts/rev}', '\\Delta z = \\frac{0.5 \\text{ mm}}{28\\,000} \\approx 0.018 \\text{ µm per count}'],
      },
      {
        title: 'Field acquisition (TeslaMap)',
        body: 'TeslaMap communicates with the teslameter and ESP32 over serial connections to coordinate movement, record the three magnetic flux density components, and visualize measurements. The field magnitude is the Euclidean norm of the measured vector; the magnitude is independent of axis orientation for an orthonormal frame. Background-field correction can use coil-off subtraction or half the difference between equal and opposite coil-current measurements, provided the background is stable and the coil response is approximately antisymmetric. The component measurements must be expressed in a common coordinate frame.',
        equations: [
          'B = \\begin{bmatrix} B_x \\\\ B_y \\\\ B_z \\end{bmatrix}',
          '|B| = \\sqrt{B_x^2 + B_y^2 + B_z^2}',
          'B_{\\mathrm{coil}} = B_{\\mathrm{on}} - B_{\\mathrm{off}}',
          'B_{\\mathrm{coil}} \\approx \\frac{B_{+} - B_{-}}{2}',
        ],
      },
      {
        title: 'Return repeatability test',
        body: 'A dial indicator records the axis position; the axis sweeps its full range to the limit switch and returns; the difference is the return-position error.',
        equations: ['e_i = x_{f,i} - x_{0,i}', '\\mathrm{MAE} = \\frac{1}{n} \\sum_{i} |e_i| \\qquad \\mathrm{RMSE} = \\sqrt{\\frac{1}{n} \\sum_{i} e_i^2}'],
      },
    ],
    results: [
      { label: 'Radial return error', value: '26.2 µm MAE', note: 'Max 48.3 µm, RMSE 32.2 µm; all 3 recorded trials within 100 µm.' },
      { label: 'Rotary return error', value: '93.1 µm MAE', note: 'Max 177.8 µm, RMSE 110.1 µm; 5 of 10 trials within 100 µm.' },
      { label: 'Field acquisition', value: 'Demonstrated', note: 'Three-axis field data acquired, saved and visualized in TeslaMap.' },
      { label: 'Z resolution', value: '≈ 18 nm / count', note: 'Theoretical; Z accuracy and repeatability not yet measured.' },
    ],
    status: {
      label: 'Status',
      value: 'Mechanical assembly, electronics and the field dataset with visualization are complete. Probe-tip accuracy across all three axes and the point-by-point comparison with Torev’s FEA (±5% target) remain to be done. Repeatability was measured at the dial-indicator contact point, not at the probe tip.',
    },
    lessons: [
      'Step size is not accuracy: every axis resolves far below 100 µm on paper, but backlash, PLA compliance, tolerances and alignment set the real precision.',
      'Angular error grows with distance from the pivot, which is why the rotary axis struggled more than the radial one.',
      'Firmware can correct predictable errors (one-direction indexing, datum placement), but only if the mechanism behaves consistently.',
    ],
    gallery: [
      { type: 'video', src: 'media/projects/torev/acquisition.mp4', poster: 'media/projects/torev/acquisition-poster.jpg', alt: 'The probe arm lowering the teslameter probe over the copper electromagnet coil', caption: 'Field acquisition: the probe positioned above the electromagnet' },
      { type: 'video', src: 'media/projects/torev/z-actuator.mp4', poster: 'media/projects/torev/z-actuator-poster.jpg', alt: 'The vertical stage: a gearmotor turning the modified micrometer to raise and lower the probe', caption: 'Z actuator: the gearmotor turning the modified micrometer' },
      { type: 'image', src: 'media/projects/torev/system.jpg', alt: 'The assembled field mapping system on a workbench: blue rotary frame, radial rail, vertical probe stage over the coil, and the control box', caption: 'The assembled system with its control box' },
      { type: 'image', src: 'media/projects/torev/electronics.jpg', alt: 'Perfboard with an ESP32, stepper and DC motor drivers, and buck converters', caption: 'Motion-control electronics: ESP32, motor drivers and buck converters' },
    ],
    links: [],
    assetSlots: ['FEA comparison plots'],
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
    showHeroPhoto: false,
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
        equations: ['C = \\frac{4 \\pi A}{P^2} \\qquad \\text{(1 for a perfect circle)}', '\\text{area} \\ge 40 \\text{ px}^2 \\qquad C \\ge 0.60 \\qquad \\text{fill} \\ge 0.62'],
      },
      {
        title: 'Camera-based distance estimate',
        body: 'With a known ball diameter D, the pinhole camera model relates apparent size to distance. Small pixel errors grow with range, so the estimate needs calibration before it can be trusted far away.',
        equations: ['d \\approx \\frac{f_x \\, D}{d_{\\mathrm{px}}}'],
      },
      {
        title: 'Following controller',
        body: 'A proportional controller turns toward the ball and regulates following distance. Forward speed drops when the ball is far from image center, and speed limits and safety checks are applied after the controller.',
        equations: ['e_x = \\frac{c_x - x_b}{c_x}', '\\omega = K_\\omega \\, e_x \\qquad v = K_v \\left( d - d_{\\mathrm{stop}} \\right)'],
      },
      {
        title: 'Gesture commands and waypoint control',
        body: 'The user points one finger down to send the robot to waypoint 1, or two fingers for waypoint 2. MediaPipe tracks the hand, and a command only counts once three confident camera frames agree, so a stray hand movement does not trigger it. The robot then stops following and remembers where it is and which way it is facing. Each waypoint is defined relative to the robot (a set distance ahead and to the side), so the robot turns it into a fixed spot on its own map. To get there, it keeps checking two things: how far away the goal is, and how much it needs to turn to face it. It turns to shrink the heading error and drives forward to close the distance.',
        equations: [
          '\\text{goal} = \\text{starting position} + \\text{waypoint offset rotated by the starting heading}',
          '\\text{distance to goal:} \\quad \\rho = \\sqrt{(x_g - x)^2 + (y_g - y)^2}',
          '\\text{heading error:} \\quad e_\\psi = \\text{direction to goal} - \\text{current heading}',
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
      { type: 'video', src: 'media/projects/parr/following-demo.mp4', poster: 'media/projects/parr/following-demo-poster.jpg', alt: 'The TurtleBot 4 following a person who holds a yellow ball on a stick around the lab', caption: 'User following: the robot tracks the yellow ball around the lab' },
      { type: 'video', src: 'media/projects/parr/ball-detection.mp4', poster: 'media/projects/parr/ball-detection-poster.jpg', alt: 'The camera detection window switching from ball not detected to a circled ball with a live distance estimate', caption: 'Ball detection in the camera feed, with the live distance estimate' },
    ],
    links: [],
    assetSlots: ['TurtleBot 4 photos', 'ROS 2 node graph', 'RViz screenshots', 'SLAM map', 'Gesture recognition screenshot'],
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
      src: 'media/projects/fridgebot/mission-runs.jpg',
      alt: 'Three full-system runs plotted over occupancy maps, with waypoints and the paths driven',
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
        equations: ['v = \\frac{v_R + v_L}{2} \\qquad \\omega = \\frac{v_R - v_L}{b}', '\\dot{x} = v \\cos\\psi \\qquad \\dot{y} = v \\sin\\psi \\qquad \\dot{\\psi} = \\omega'],
      },
      {
        title: 'ICP odometry',
        body: 'Point-to-plane ICP finds the rotation and translation that best align each scan with the map, using distance along the surface normal.',
        equations: ['(R^*, t^*) = \\operatorname{arg\\,min}_{R, \\, t} \\sum_{i} \\left[ n_i^{\\top} \\left( R \\, p_i + t - q_i \\right) \\right]^2'],
      },
      {
        title: 'Stopping-distance model',
        body: 'The robot often entered the goal region and kept rolling. Braking alone at 0.55 m/s and 0.15 m/s² takes about 1.01 m. Adding a fitted 0.68 s response delay gives about 1.38 m, which matched 27 logged legs within 0.13 m RMS.',
        equations: ['d_s = v \\tau + \\frac{v^2}{2a}', 'v_{\\mathrm{max}}(d) = a \\left( \\sqrt{\\tau^2 + \\frac{2d}{a}} - \\tau \\right)'],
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
      { type: 'image', src: 'media/projects/fridgebot/robot.jpg', alt: 'FridgeBot V2 in the lab: a white enclosure on a four-wheel chassis with a Velodyne LiDAR on top', caption: 'FridgeBot V2 with its Velodyne LiDAR' },
      { type: 'image', src: 'media/projects/fridgebot/chassis.jpg', alt: 'Underside of the chassis showing gear motors and motor driver', caption: 'Chassis and drivetrain' },
      { type: 'image', src: 'media/projects/fridgebot/docking.jpg', alt: 'Bar charts of final docking distance and orientation over five trials', caption: 'Docking distance and orientation across five isolated trials' },
    ],
    links: [],
    assetSlots: ['System architecture diagram', 'Docking video'],
  },
];

export function getProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}
