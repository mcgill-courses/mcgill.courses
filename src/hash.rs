use super::*;

pub(crate) trait Hash {
  fn hash(&self) -> Result<Vec<u8>>;
}

impl Hash for InitializeOptions {
  fn hash(&self) -> Result<Vec<u8>> {
    let mut hasher = Sha256::new();
    let mut buffer = [0; 8192];

    for path in seed_paths(self)? {
      let mut file = File::open(&path)?;
      let mut digest = Sha256::new();

      loop {
        let count = file.read(&mut buffer)?;
        if count == 0 {
          break;
        }
        digest.update(&buffer[..count]);
      }

      hasher
        .update(Sha256::digest(path.file_name().unwrap().as_encoded_bytes()));
      hasher.update(digest.finalize());
    }

    Ok(hasher.finalize().to_vec())
  }
}

#[cfg(test)]
mod tests {
  use {super::*, tempfile::tempdir};

  #[test]
  fn hash_selected_files() {
    let directory = tempdir().unwrap();
    let options = InitializeOptions {
      source: directory.path().to_path_buf(),
      latest_courses: true,
      skip_reviews: true,
      ..Default::default()
    };

    let courses = options.source.join("courses-2026-2027.json");
    let averages = options.source.join("course-averages.json");

    fs::write(&averages, "foo").unwrap();
    fs::write(&courses, "bar").unwrap();

    let hash = options.hash().unwrap();

    fs::write(options.source.join("courses-2025-2026.json"), "baz").unwrap();
    fs::write(options.source.join("reviews.json"), "qux").unwrap();
    assert_eq!(options.hash().unwrap(), hash);

    fs::write(&courses, "bar".repeat(4096)).unwrap();
    let changed = options.hash().unwrap();
    assert_ne!(changed, hash);

    fs::write(&courses, format!("{}foo", "bar".repeat(4096))).unwrap();
    assert_ne!(options.hash().unwrap(), changed);
  }
}
