# Optional cloud matches

Connect to view account history for the current game version. Copying a guest checkpoint is explicit and leaves guest progress in place. Choose **Restore and play** to enter an isolated in-memory session. Use **Save cloud progress** to upload the last delivery checkpoint. Looking at another tab keeps the session open. Save before leaving the page. Leaving the page, quitting, disconnecting or signing out in another tab ends the session and discards unsaved cloud progress.

Completion is manual and unverified. A conflict requires restoring the latest revision. The client never retries a conflicting write automatically. Creating the record and saving its first checkpoint are separate operations, so an interrupted first upload can leave an empty record.
