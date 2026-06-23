# Git Repo Lazy Discovery

This extension does one thing:

- when you open a file, run `git rev-parse --show-toplevel` from that file's directory
- if the returned repository is not already open in Source Control, call VS Code's built-in Git command to open it

It does not scan the whole workspace up front.
