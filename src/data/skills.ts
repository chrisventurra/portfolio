// ─────────────────────────────────────────────────────────────
// SKILLS
// Each skill has a short, specific description of where you used it.
// `projects` lists project slugs from projects.ts (shown as links).
// No percentages or progress bars on purpose.
// ─────────────────────────────────────────────────────────────
import type { SkillGroup } from './types';

export const skillGroups: SkillGroup[] = [
  {
    id: 'programming',
    label: 'Programming',
    code: 'SYS.01',
    skills: [
      { name: 'C++', detail: 'Mission logic and velocity control nodes for an autonomous mobile robot on ROS 2.', projects: ['parr'] },
      { name: 'Python', detail: 'Perception nodes for color-based ball tracking and MediaPipe hand-gesture recognition.', projects: ['parr'] },
      { name: 'MATLAB', detail: 'System identification of a cable-driven exoskeleton, and analysis of ROS 2 navigation logs: waypoint error, resting position and velocity tracking.', projects: ['exoskeleton', 'fridgebot'] },
    ],
  },
  {
    id: 'robotics',
    label: 'Robotics',
    code: 'SYS.02',
    skills: [
      { name: 'ROS 2', detail: 'Used to connect perception, control, and navigation components in autonomous robotic systems.', projects: ['parr', 'fridgebot'] },
      { name: 'Nav2', detail: 'Waypoint navigation on saved indoor maps; tested map-based navigation and analyzed its stopping behavior.', projects: ['parr', 'fridgebot'] },
      { name: 'SLAM', detail: 'Built indoor maps for navigation, and worked with RTAB-Map with LiDAR ICP odometry on a robot without wheel encoders.', projects: ['parr', 'fridgebot'] },
      { name: 'OpenCV', detail: 'HSV thresholding, contour filtering by area, circularity and fill, and enclosing-circle fitting for marker tracking.', projects: ['parr'] },
      { name: 'Computer vision', detail: 'Marker detection, pinhole-model distance estimation, and hand-landmark gesture commands.', projects: ['parr'] },
      { name: 'Sensor integration', detail: 'IMUs for joint angle, encoders for cable travel, LiDAR for safety and localization, a three-axis teslameter for field data.', projects: ['exoskeleton', 'parr', 'torev-field-mapping'] },
    ],
  },
  {
    id: 'controls',
    label: 'Controls',
    code: 'SYS.03',
    skills: [
      { name: 'PID control', detail: 'Used in motor control and motion tracking applications, from hand tuning to pole placement on an identified model.', projects: ['exoskeleton'] },
      { name: 'Feedback control', detail: 'Closed loops on IMU angle, camera error and robot pose, with saturation and rate limits for noisy sensors.', projects: ['exoskeleton', 'parr'] },
      { name: 'System identification', detail: 'Gray-box modeling from measured input-output data: deadband, motor gain and an integrator plant G(s).', projects: ['exoskeleton'] },
      { name: 'Motion planning', detail: 'Waypoint goals transformed into the odometry frame, and a distance-based speed limit derived from a stopping model.', projects: ['parr', 'fridgebot'] },
      { name: 'Trajectory tracking', detail: 'Tracking repeated elbow flexion profiles and evaluating tracking error.', projects: ['exoskeleton'] },
    ],
  },
  {
    id: 'hardware',
    label: 'Hardware',
    code: 'SYS.04',
    skills: [
      { name: 'Microcontrollers', detail: 'Teensy 4.1 running a real-time control loop for an exoskeleton; ESP32 control of a three-axis motion stage.', projects: ['exoskeleton', 'torev-field-mapping'] },
      { name: 'Motor drivers', detail: 'PWM control of DC gearmotors through DRV8871 drivers, including deadband compensation.', projects: ['exoskeleton'] },
      { name: 'IMUs', detail: 'BNO055 orientation sensing for elbow angle feedback, and the noise problems that come with it.', projects: ['exoskeleton'] },
      { name: 'Encoders', detail: 'Converting encoder counts to cable travel and to micrometer-stage height (about 18 nm per count, theoretical).', projects: ['exoskeleton', 'torev-field-mapping'] },
      { name: 'Stepper motors', detail: 'Step-to-distance math for geared rotary and lead-screw axes, plus homing with proximity sensors.', projects: ['torev-field-mapping'] },
      { name: 'Mechanical systems', detail: 'Cable transmissions, lead screws, gearboxes and backlash; testing return repeatability with a dial indicator.', projects: ['torev-field-mapping', 'exoskeleton'] },
    ],
  },
  {
    id: 'tools',
    label: 'Engineering tools',
    code: 'SYS.05',
    skills: [
      // EDIT ME: make these two more specific (e.g. name your CAD package).
      { name: 'Git', detail: 'Version control for team robotics code.' },
      { name: 'Linux', detail: 'The working environment for ROS 2 development on the robots.', projects: ['parr', 'fridgebot'] },
      { name: 'CAD', detail: 'Mechanical design and documentation of project hardware.', projects: ['torev-field-mapping'] },
      { name: 'Simulation', detail: 'Closed-loop response modeling in MATLAB and FEA-informed design decisions.', projects: ['exoskeleton'] },
    ],
  },
];
