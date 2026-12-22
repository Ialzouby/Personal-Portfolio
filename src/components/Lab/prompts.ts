/* The motions the robot can be asked for. In a file of its own: the page needs the list at once, and
   importing it from scene.ts would bring the whole 3D engine along. */
export const PROMPTS = [
  { id: "wave", label: "Wave with the right hand", text: "a person waves with the right hand", hot: [2] },
  { id: "flex", label: "Flex both arms", text: "a person flexes both arms", hot: [2] },
  { id: "squat", label: "Do a deep squat", text: "a person does a deep squat", hot: [4, 5] },
  { id: "dance", label: "Dance to the beat", text: "a person dances to the beat", hot: [2] },
];
