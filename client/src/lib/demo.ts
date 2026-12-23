/** Whether this is the public demo, where visitors cannot choose what the server contacts. */
export const isPublicDemo = () => import.meta.env.DEMO_MODE === 'true';
