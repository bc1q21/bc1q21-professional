# Professional deployment authorization (candidate; not yet installed)

Two independent approvals are required: the owner approves the exact reviewed main
commit on the VPS using the existing owner login, and approves the GitHub production
environment. A GitHub session alone must not authorize the server-side release.

After review and explicitly authorized server installation, the owner uses:

    sudo /usr/local/sbin/bc1q21-professional-authorize <full-reviewed-main-commit>

The helper creates a root-owned one-use approval that expires after one hour.
If a deployment attempt consumes approval and then fails, investigate before retrying
and issue a fresh approval only for the current, reviewed main commit. GitHub's
required reviewer, main-only environment, no admin bypass, and environment-scoped
credentials remain in place. Do not grant the deployment service account access
to the authorization helper, approval file, or its parent directories for writing.

The deployer independently verifies the fetched and public main identities, compares
the reviewed static allowlist against the root-owned copy, consumes approval before
staging and checks main again before activation. Existing exact asset integrity,
health verification, pending-state protection and automatic restoration of the previous
immutable release remain. The SSH deployment entry cannot deploy an older commit.
Emergency manual restoration remains a separate owner-authorized server operation
using the recorded previous release and verification procedure, not a GitHub deploy
command. The owner approval is an alternative to independently signed release tags;
it does not claim that the server verifies signed tags.

Before installation, confirm the installed deployer/entry/policy checksums and root
ownership, the existing sudo policy (deploy account must not be able to authorize
or modify root-controlled code), effective SSH forwarding/PTY/command restrictions,
and the stored host fingerprint format without displaying secret values. Confirm
whether additional server/account settings require repair. Preserve exact installed
files and rollback metadata. Install only reviewed candidate code, with helper
root:root mode 0700 and deployer root-controlled, from a verified source; do not
install from a writable checkout. Verify the deployment account cannot invoke
the helper or access/write the approval record. Require the new CI check on main
only after a successful qualification run. Never grant the CI test job production
secrets or permit a direct push/bypass. Review account MFA/token hygiene separately.

No customer or Retail software changes are required by this candidate. Do not test
with real Bitcoin or privately held wallet evidence.
