use super::*;

#[derive(Debug)]
pub(crate) enum Seed {
  CourseAverages(Vec<CourseAverage>),
  Courses(Vec<Course>),
  Reviews(Vec<Review>),
  Unknown,
}

enum Kind {
  CourseAverages,
  Courses,
  Reviews,
}

impl Kind {
  fn from_path(path: &Path) -> Option<Self> {
    match path.file_name()?.to_str()? {
      "course-averages.json" => Some(Self::CourseAverages),
      "reviews.json" => Some(Self::Reviews),
      "courses.json" => Some(Self::Courses),
      name if name.starts_with("courses-") && name.ends_with(".json") => {
        Some(Self::Courses)
      }
      _ => None,
    }
  }
}

impl Seed {
  pub(crate) fn read(path: &Path) -> Result<Self> {
    let content = fs::read_to_string(path)?;

    Ok(match Kind::from_path(path) {
      Some(Kind::CourseAverages) => {
        Self::CourseAverages(serde_json::from_str(&content)?)
      }
      Some(Kind::Courses) => Self::Courses(serde_json::from_str(&content)?),
      Some(Kind::Reviews) => Self::Reviews(serde_json::from_str(&content)?),
      None => {
        if let Ok(averages) = serde_json::from_str(&content) {
          Self::CourseAverages(averages)
        } else if let Ok(courses) = serde_json::from_str(&content) {
          Self::Courses(courses)
        } else if let Ok(reviews) = serde_json::from_str(&content) {
          Self::Reviews(reviews)
        } else {
          Self::Unknown
        }
      }
    })
  }
}

pub fn seed_paths(options: &InitializeOptions) -> Result<Vec<PathBuf>> {
  let paths = if options.source.is_file() {
    vec![options.source.clone()]
  } else {
    let mut paths = fs::read_dir(&options.source)?
      .map(|entry| entry.map(|entry| entry.path()))
      .collect::<std::io::Result<Vec<_>>>()?;
    paths.sort();
    paths
  };

  if !options.latest_courses && !options.skip_courses && !options.skip_reviews {
    return Ok(paths);
  }

  let mut selected = Vec::new();
  let mut courses = Vec::new();

  for path in paths {
    let kind = match Kind::from_path(&path) {
      Some(kind) => Some(kind),
      None => match Seed::read(&path)? {
        Seed::Courses(_) => Some(Kind::Courses),
        Seed::Reviews(_) => Some(Kind::Reviews),
        Seed::CourseAverages(_) => Some(Kind::CourseAverages),
        Seed::Unknown => None,
      },
    };

    match kind {
      Some(Kind::Courses) if options.skip_courses => continue,
      Some(Kind::Courses) if options.latest_courses => courses.push(path),
      Some(Kind::Reviews) if options.skip_reviews => continue,
      _ => selected.push(path),
    }
  }

  if let Some(latest) = courses.pop() {
    selected.insert(0, latest);
  }

  Ok(selected)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn select_seed_paths() {
    let directory = TempDir::new().unwrap();
    let source = directory.path();
    let averages = source.join("course-averages.json");
    let old = source.join("courses-2025-2026.json");
    let new = source.join("courses-2026-2027.json");
    let reviews = source.join("reviews.json");

    for path in [&new, &old, &reviews, &averages] {
      fs::write(path, [0xff]).unwrap();
    }

    #[track_caller]
    fn case(
      source: &Path,
      latest_courses: bool,
      skip_courses: bool,
      skip_reviews: bool,
      expected: &[&Path],
    ) {
      let options = InitializeOptions {
        source: source.to_path_buf(),
        latest_courses,
        skip_courses,
        skip_reviews,
        ..Default::default()
      };

      assert_eq!(seed_paths(&options).unwrap(), expected);
    }

    case(
      source,
      false,
      false,
      false,
      &[&averages, &old, &new, &reviews],
    );
    case(source, true, false, true, &[&new, &averages]);
    case(source, true, true, false, &[&averages, &reviews]);
    case(&new, false, false, true, &[&new]);

    let custom = source.join("foo");
    fs::write(&custom, serde_json::to_vec(&[Course::default()]).unwrap())
      .unwrap();
    case(source, true, false, false, &[&custom, &averages, &reviews]);
  }
}
