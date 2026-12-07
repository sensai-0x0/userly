# GitHub

Read-only repository snapshots connect a web journey to files at a pinned commit.

**Research phase:** Discovery

**Integration scope:** Public commit and tree metadata.

## Setup

1. Open **Studio → Repository snapshot** and confirm that you are authorised to inspect the repository.
2. Enter the public `owner/repository`, full 40-character commit SHA. Approve the read-only snapshot, then inspect the snapshot and select the journey file.

Public snapshots use GitHub’s unauthenticated REST API. Private repositories require a separately authorised adapter with read-only Contents access.

[Official Git trees guide](https://docs.github.com/en/rest/git/trees)
