// Which build this is: the Git commit Render deployed (RENDER_GIT_COMMIT), or when this process started, on your own computer
const STARTED_AT = new Date().toISOString();
export const buildName = () => process.env.RENDER_GIT_COMMIT || STARTED_AT;
