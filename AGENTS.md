# Local Guide release workflow

For each completed change, update CHANGELOG.md, test the affected behavior, review the staged files, commit and push to praveenmk4/localguide, and verify the remote commit. Keep unrelated workspace files, signing keys, environment values and build outputs out of Git.

Collect pending changes under Unreleased. At release, move shipped changes into a dated version section, increment the Android version code for new APKs, and check that the version name matches the release. Use semantic version tags, create an annotated tag on the tested commit and push it without rewriting existing tags. Verify the tag and report testing limits and deployment status separately. Never claim a cloud rollout from a Git push alone.
