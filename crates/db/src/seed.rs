use super::*;

#[derive(Debug, PartialEq)]
pub(crate) enum Seed {
  CourseAverages(PathBuf),
  Courses(PathBuf),
  Reviews(PathBuf),
}

impl Seed {
  pub(crate) fn collect(options: &InitializeOptions) -> Result<Vec<Self>> {
    let paths = if options.source.is_file() {
      vec![options.source.clone()]
    } else {
      let mut paths = fs::read_dir(&options.source)?
        .map(|entry| entry.map(|entry| entry.path()))
        .collect::<std::io::Result<Vec<_>>>()?;

      paths.sort();

      paths
    };

    let mut seeds = Vec::new();
    let mut courses = Vec::new();

    for path in paths {
      let Some(seed) = Self::from_path(path)? else {
        continue;
      };

      match seed {
        Self::Courses(_) if options.skip_courses => continue,
        Self::Reviews(_) if options.skip_reviews => continue,
        Self::Courses(_) if options.latest_courses => courses.push(seed),
        _ => seeds.push(seed),
      }
    }

    if let Some(latest) = courses.pop() {
      seeds.insert(0, latest);
    }

    Ok(seeds)
  }

  fn from_path(path: PathBuf) -> Result<Option<Self>> {
    let mut reader = BufReader::new(File::open(&path)?);

    if Self::peek_non_whitespace(&mut reader)? != Some(b'[') {
      warn!(
        "Unknown seed type encountered from {}, continuing...",
        path.display()
      );

      return Ok(None);
    }

    reader.consume(1);

    if Self::peek_non_whitespace(&mut reader)? == Some(b']') {
      return Ok(None);
    }

    let first = Value::deserialize(&mut Deserializer::from_reader(reader))?;

    let seed = if CourseAverage::deserialize(&first).is_ok() {
      Self::CourseAverages(path)
    } else if Course::deserialize(&first).is_ok() {
      Self::Courses(path)
    } else if Review::deserialize(&first).is_ok() {
      Self::Reviews(path)
    } else {
      warn!(
        "Unknown seed type encountered from {}, continuing...",
        path.display()
      );

      return Ok(None);
    };

    Ok(Some(seed))
  }

  fn peek_non_whitespace(reader: &mut impl BufRead) -> Result<Option<u8>> {
    while let Some(&byte) = reader.fill_buf()?.first() {
      if !byte.is_ascii_whitespace() {
        return Ok(Some(byte));
      }

      reader.consume(1);
    }

    Ok(None)
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn select_seeds() {
    let directory = TempDir::new().unwrap();

    let source = directory.path();

    let averages = source.join("foo");
    let old = source.join("bar");
    let new = source.join("baz");
    let reviews = source.join("qux");

    let average = serde_json::to_string(&CourseAverage::default()).unwrap();
    let course = serde_json::to_string(&Course::default()).unwrap();
    let review = serde_json::to_string(&Review::default()).unwrap();

    fs::write(&averages, format!("[{average}]")).unwrap();
    fs::write(&old, format!("[{course}]")).unwrap();
    fs::write(&new, format!("  [ {course},")).unwrap();
    fs::write(&reviews, format!("[{review}]")).unwrap();
    fs::write(source.join("quux"), "[ ]").unwrap();

    let options = InitializeOptions {
      source: source.to_path_buf(),
      latest_courses: true,
      skip_reviews: true,
      ..Default::default()
    };

    assert_eq!(
      Seed::collect(&options).unwrap(),
      [Seed::Courses(new), Seed::CourseAverages(averages.clone())]
    );

    let options = InitializeOptions {
      skip_courses: true,
      skip_reviews: false,
      ..options
    };

    assert_eq!(
      Seed::collect(&options).unwrap(),
      [Seed::CourseAverages(averages), Seed::Reviews(reviews)]
    );
  }
}
