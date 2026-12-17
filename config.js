// Study Buddy settings.
//
// workerUrl: the address of your Cloudflare Worker, ending in /chat.
// Leave it empty ('') to always use Demo mode (practice replies).
// DEPLOY.md, step 6, shows where it comes from.
//
// If the Worker can't be reached, or its daily budget or a limit is used up,
// the page switches to Demo mode on its own and tries the live tutor again
// later. Add ?demo=1 to the page address to show Demo mode on purpose.
window.STUDY_BUDDY_CONFIG = {
  workerUrl: 'https://study-buddy-dust-bowl.meadorjetton.workers.dev/chat'
};
