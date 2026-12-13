# Troubleshooting

[← OpenCode Toolkit](../README.md)

Start with the installation method you used. These steps cover the installation
and update situations documented by this project.

| Situation | Next step |
| --- | --- |
| Git-based installation fails during repository preparation | Use a [local Git clone](installation.md#use-a-local-git-clone) and configure its absolute path. |
| Git is unavailable, or the configured plugin folder has no `.git` metadata | [Install or update from a source archive](installation.md#install-or-update-from-a-source-archive). |
| `opencode plugin update` does not update a local-path installation | For a Git clone, run the documented `git pull --ff-only` command in [Use a local Git clone](installation.md#use-a-local-git-clone). For a non-Git folder, replace it using the [source archive method](installation.md#install-or-update-from-a-source-archive). |
| The archive update changed `package-lock.json` | Run `npm ci` from the plugin directory, then use `/reload` or restart OpenCode as described in the [archive instructions](installation.md#install-or-update-from-a-source-archive). |

If these steps do not resolve the problem, [open an issue](https://github.com/sandroneves/opencode-toolkit/issues)
with the OpenCode version, installation method, command used, and exact error
message. Remove personal information from paths and never include API keys,
access tokens, or authentication files.
