import boto3

s3 = boto3.client(
    "s3",
    endpoint_url="http://localhost:4566",
    aws_access_key_id="test",
    aws_secret_access_key="test",
    region_name="ap-south-1"
)

response = s3.list_buckets()

print("S3 Buckets:")

for bucket in response["Buckets"]:
    print(bucket["Name"])