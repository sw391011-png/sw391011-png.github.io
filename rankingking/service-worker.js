/* Compatibility entry point; register /rankingking/sw.js to preserve push subscriptions.
   Both scripts use the same implementation, but the site never registers a second worker. */
importScripts("./sw.js");
