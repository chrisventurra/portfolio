// ─────────────────────────────────────────────────────────────
// YOUR PERSONAL INFORMATION
// Edit the text and links here. Empty strings ('') hide a link
// button on the live site (it shows as "link coming soon").
// ─────────────────────────────────────────────────────────────

export const profile = {
  name: 'Chris Ventura',
  fullName: 'Chris Valencia Ventura',
  initials: 'CV',
  disciplines: ['Robotics', 'Mechatronics', 'Controls'],
  location: 'Arlington, VA',
  intro:
    'I design and build systems that bring together mechanical design, sensing, and control.',

  about: [
    'I am a Mechanical Engineering student at the University of Virginia with interests in robotics, controls, and autonomous systems. My work brings together mechanical design, sensing, programming, and feedback control to solve engineering problems.',
    'Most of my projects end up in the same place: a model that looks right on paper meets real hardware, and the interesting work is figuring out why they disagree. Friction, backlash, sensor noise and delay have taught me more than any clean simulation.',
  ],

  /** Put a portrait at public/media/about/portrait.jpg and set this to that path. */
  portrait: 'media/about/portrait.jpg',

  contact: {
    email: 'chrisventurra14@gmail.com',
    linkedin: 'https://www.linkedin.com/in/christopher-v-v/', // e.g. 'https://www.linkedin.com/in/your-name'
    github: '', // e.g. 'https://github.com/your-name'
    resume: '', // e.g. 'resume/Chris-Ventura-Resume.pdf' (put the PDF in public/resume/)
  },

  education: [
    {
      title: 'B.S. Mechanical Engineering',
      org: 'University of Virginia',
      period: 'Expected May 2027',
      detail: 'Coursework projects in autonomous mobile robots, experimental robotics and mechanical design.',
    },
  ],

  research: [
    {
      title: 'Cable-driven exoskeleton',
      org: 'WEARLab, University of Virginia',
      period: 'Summer 2026',
      detail:
        'Feedback control and gray-box system identification for a wearable, cable-actuated elbow exoskeleton. Advised by Professor Sun.',
    },
  ],

  experience: [
    {
      title: 'Senior capstone: 3D magnetic field mapping system',
      org: 'Sponsored by Torev Motors',
      period: 'Fall 2026',
      detail: 'Motor control, homing, and motion math for a cylindrical-coordinate probe positioner.',
    },
    {
      title: 'Autonomous robotics projects',
      org: 'University of Virginia',
      period: 'Fall 2026',
      detail: 'PARR (TurtleBot 4, vision and gesture control) and FridgeBot V2 (LiDAR SLAM and navigation).',
    },
  ],

  /** EDIT ME: add clubs, teams, mentoring, or leadership roles. Leave empty to hide. */
  leadership: [] as { title: string; org: string; period: string; detail: string }[],

  careerInterests: [
    'Robotics and autonomous systems',
    'Feedback control and state estimation',
    'Modeling and identifying physical systems',
    'Electromechanical design that works under changing conditions',
    'Graduate research in robotics, dynamics and control',
  ],
};

export type Profile = typeof profile;
