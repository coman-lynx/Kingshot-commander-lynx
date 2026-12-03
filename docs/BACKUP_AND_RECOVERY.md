# Backup and recovery

This repository includes a local helper for creating an encrypted PostgreSQL logical backup of the Kingshot Commander Lynx Supabase database.

## Important scope and limitations

- The script backs up PostgreSQL database contents only.
- It does not back up Supabase Storage object bytes, project secrets, Edge Function source/configuration, Auth provider settings, or other project-level configuration. Keep those separately using their supported export/deployment procedures.
- A script in GitHub is not itself a backup. A backup exists only after the script completes successfully and the encrypted output has been verified.
- Never commit database connection strings, passwords, encryption passphrases, or generated database dumps to this repository.
- Prefer running the script on a trusted computer and storing the encrypted result in a private, access-controlled location.

## Create an encrypted backup

Requirements: PostgreSQL client tools (pg_dump) and OpenSSL.

1. Obtain the database connection URI from the Supabase Dashboard using a secure method. Do not paste it into chat or commit it to Git.
2. In a local terminal, set it only in your shell environment:

   ```bash
   export DATABASE_URL='postgresql://...'
   ```

3. Run:

   ```bash
   bash scripts/create_encrypted_backup.sh
   ```

   Optionally pass an output path:

   ```bash
   bash scripts/create_encrypted_backup.sh /secure/path/kingshot.dump.enc
   ```

4. OpenSSL prompts for an encryption passphrase. Use a strong, unique passphrase and store it separately from the encrypted backup.
5. Confirm the output file exists and has a non-zero size. Keep at least one additional copy in a separate secure location.
6. Unset the connection string when finished:

   ```bash
   unset DATABASE_URL
   ```

The script uses a custom-format pg_dump file, then encrypts it with AES-256-CBC, PBKDF2, and 600,000 iterations. Its temporary plaintext dump is removed when the script exits.

## Restore test

A backup should be tested before it is relied on. Decrypt it to a protected local path, then inspect it with pg_restore --list. Restore only into an intended recovery database after reviewing the target and the Supabase restore guidance. Do not test by overwriting the production project.

Example decryption (OpenSSL prompts for the passphrase):

```bash
umask 077
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 \
  -in kingshot-db.dump.enc -out kingshot-db.dump
pg_restore --list kingshot-db.dump
```

Delete the decrypted file securely when the test is complete. A successful decrypt and archive listing is a useful integrity check, but a full restore test is stronger.

## Operational safeguards

- Schedule backups according to the project's recovery needs; this script does not schedule or automatically upload backups.
- Record when each backup was created and when it was last restore-tested.
- Keep encryption keys/passphrases separate from backup files.
- Do not run destructive restore commands against production without an independently verified backup and an explicit recovery plan.
