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
    let name = path.file_name().and_then(|name| name.to_str());

    let seed = match name {
      Some("course-averages.json") => Self::CourseAverages(path),
      Some("reviews.json") => Self::Reviews(path),
      Some("courses.json") => Self::Courses(path),
      Some(name) if name.starts_with("courses-") && name.ends_with(".json") => {
        Self::Courses(path)
      }
      _ => {
        let content = fs::read_to_string(&path)?;

        if serde_json::from_str::<Vec<CourseAverage>>(&content).is_ok() {
          Self::CourseAverages(path)
        } else if serde_json::from_str::<Vec<Course>>(&content).is_ok() {
          Self::Courses(path)
        } else if serde_json::from_str::<Vec<Review>>(&content).is_ok() {
          Self::Reviews(path)
        } else {
          warn!(
            "Unknown seed type encountered from {}, continuing...",
            path.display()
          );

          return Ok(None);
        }
      }
    };

    Ok(Some(seed))
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn custom_seed_filename() {
    let directory = TempDir::new().unwrap();

    let path = directory.path().join("foo");

    fs::write(&path, serde_json::to_vec(&[Course::default()]).unwrap())
      .unwrap();

    assert_eq!(
      Seed::from_path(path.clone()).unwrap(),
      Some(Seed::Courses(path))
    );
  }

  #[test]
  fn select_seeds() {
    let directory = TempDir::new().unwrap();

    let source = directory.path();

    let averages = source.join("course-averages.json");
    let old = source.join("courses-2025-2026.json");
    let new = source.join("courses-2026-2027.json");
    let reviews = source.join("reviews.json");

    for path in [&new, &old, &reviews, &averages] {
      fs::write(path, [0xff]).unwrap();
    }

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
