use super::*;

#[async_trait]
pub(crate) trait Object {
  async fn get(&self, bucket: &str, key: &str) -> Result<Option<Vec<u8>>>;
  async fn put(&self, bucket: &str, key: &str, value: Vec<u8>) -> Result;
}

#[async_trait]
impl Object for S3Client {
  async fn get(&self, bucket: &str, key: &str) -> Result<Option<Vec<u8>>> {
    let response = self.get_object().bucket(bucket).key(key).send().await;

    match response {
      Ok(response) => {
        Ok(Some(response.body.collect().await?.into_bytes().to_vec()))
      }
      Err(error)
        if error.as_service_error().is_some_and(|e| e.is_no_such_key()) =>
      {
        Ok(None)
      }
      Err(error) => Err(error.into()),
    }
  }

  async fn put(&self, bucket: &str, key: &str, value: Vec<u8>) -> Result {
    self
      .put_object()
      .bucket(bucket)
      .key(key)
      .body(ByteStream::from(value))
      .send()
      .await?;

    Ok(())
  }
}
