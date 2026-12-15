use {super::*, std::path::Path};

pub(crate) fn source_hash<'a>(
  paths: impl IntoIterator<Item = &'a Path>,
) -> Result<Vec<u8>> {
  let mut hasher = Sha256::new();

  let mut buffer = [0; 8192];

  for path in paths {
    let mut file = File::open(path)?;

    let mut digest = Sha256::new();

    loop {
      let count = file.read(&mut buffer)?;

      if count == 0 {
        break;
      }

      digest.update(&buffer[..count]);
    }

    let name = path.file_name().unwrap_or_default();

    hasher.update(Sha256::digest(name.as_encoded_bytes()));
    hasher.update(digest.finalize());
  }

  Ok(hasher.finalize().to_vec())
}

#[cfg(test)]
mod tests {
  use {super::*, tempfile::tempdir};

  #[test]
  fn hash_multiple_buffers() {
    let directory = tempdir().unwrap();

    let path = directory.path().join("foo");

    let content = "bar".repeat(4096);

    fs::write(&path, &content).unwrap();

    let hash = source_hash([path.as_path()]).unwrap();

    fs::write(&path, format!("{content}baz")).unwrap();

    assert_ne!(source_hash([path.as_path()]).unwrap(), hash);
  }
}
