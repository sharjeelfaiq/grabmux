# The button over other apps

The owner wanted this on 2026-12-31 (GM-577): a Grabmux button over the videos in other apps that opens the panel for
downloads. It needs Android's access called accessibility. It is a part of its own, so that it can be taken out without
touching anything else. The owner decided that it goes when somebody cannot install or update Grabmux because of it, or when it
does not work on a real phone.

## How to take it out

1. Delete `mobile/modules/grabmux-button/`, `mobile/src/features/button/` and this page. Android then finds no trace of the
   access in the app, because the module brings its own manifest.
2. Take out the lines that name them. `mobile/tests/unit/button/button.test.tsx` lists the files, and is deleted too.
