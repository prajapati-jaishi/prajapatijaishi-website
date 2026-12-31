---
title: Use your home internet from anywhere with a Tailscale exit node
summary: Travelling and your bank app suddenly treats you like a stranger because you're logging in from another country? You can carry your home internet in your pocket, for free.
date: 2026-12-30
time: 07:11
category: Tips and how-to
status: published
format: post
facebook: https://www.facebook.com/1833525682114158/posts/1856107199856006
---
Travelling and your bank app suddenly treats you like a stranger because you're logging in from another country? You can carry your home internet in your pocket, for free.
Tailscale is a free app for Windows, Mac, Linux, iPhone and Android that joins all your devices into one private network, built on WireGuard. The free Personal plan covers up to 6 users with unlimited devices.
The part most people never use is the exit node. On the PC you leave at home, open Tailscale, choose Exit Node, then Run as exit node, and approve it once on the Machines page of the admin console.
Now from your phone, anywhere in the world, go to the Exit Node section and pick that PC. Your traffic goes out through your own home connection, so sites see your usual home IP and the hotel or airport Wi-Fi only sees encrypted traffic. Turn on Allow LAN access if you still need the printer or TV on the network you're on.
Would you use this more for travel or for getting into your home PC while you're out?

## More details

On Linux it's all in the terminal. Turn on IP forwarding first, then run sudo tailscale set --advertise-exit-node on the home machine. On the device you're travelling with, tailscale exit-node list shows what's available and tailscale set --exit-node=<name> --exit-node-allow-lan-access=true switches it on. To go back to normal, run tailscale set --exit-node= with nothing after the equals sign, or pick None in the app.

On a Windows PC that acts as the exit node, right-click the Tailscale icon in the system tray, go to Preferences and tick Run unattended. That keeps it running after you log out or after a Windows update restarts the PC, so it doesn't drop just when you're away.

One thing to keep in mind: the home PC has to stay on and awake, and your speed abroad can't be faster than your home upload speed. An old laptop or a mini PC plugged in at home makes a good always-on exit node.
