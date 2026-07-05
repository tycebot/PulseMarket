# Cline Execution Doc 01: AWS Infrastructure

## Project Context

PulseMarket is an ETF market comparison dashboard. You are building the AWS data lake infrastructure from scratch. Nothing exists yet.

**Project root:** `C:\Scripts\pulse-market\`
**This doc builds:** S3 buckets, Glue catalog, Athena workgroup, IAM roles, Step Functions, EventBridge Scheduler — all defined in a single AWS SAM template.

## Prerequisites

- AWS CLI installed and configured (`aws configure` done, region us-east-1)
- AWS SAM CLI installed (`sam --version` works)
- Docker Desktop running (needed for `sam build --use-container` in later docs)

## Goal

Deploy all AWS infrastructure via `sam deploy`. After this doc, the data lake skeleton exists in AWS but the Lambda functions are placeholders only — the real Lambda code comes in Docs 02 and 03.

## Project Structure After This Doc

```
infrastructure/
├── template.yaml          # SAM template — all AWS resources
├── samconfig.toml         # SAM deploy defaults
├── functions/
│   ├── ingest/
│   │   └── handler.py    # placeholder
│   └── materialize/
│       └── handler.py    # placeholder
```

---

## Steps

### Step 1: Create directory structure

Run these commands in the `C:\Scripts\pulse-market` directory:

```bash
mkdir -p infrastructure/functions/ingest
mkdir -p infrastructure/functions/materialize
mkdir -p infrastructure/scripts
```

---

### Step 2: Create placeholder Lambda handlers

**File: `infrastructure/functions/ingest/handler.py`**

```python
def handler(event, context):
    return {"statusCode": 200, "message": "placeholder"}
```

**File: `infrastructure/functions/materialize/handler.py`**

```python
def handler(event, context):
    return {"statusCode": 200, "message": "placeholder"}
```

---

### Step 3: Create the SAM template

**File: `infrastructure/template.yaml`**

```yaml
AWSTemplateFormatVersion: '2010-09-09'
Transform: AWS::Serverless-2016-10-31
Description: PulseMarket data lake infrastructure

Parameters:
  BucketName:
    Type: String
    Default: pulsemarket-lake
    Description: S3 data lake bucket name (must be globally unique — append your account ID if needed)

Globals:
  Function:
    Timeout: 300
    Runtime: python3.12
    MemorySize: 1024
    Environment:
      Variables:
        BUCKET_NAME: !Ref BucketName
        ATHENA_RESULTS_BUCKET: !Sub "${BucketName}-athena-results"
        GLUE_DATABASE: pulsemarket_db
        GLUE_TABLE: etf_ohlcv
        AWS_REGION_NAME: us-east-1

Resources:

  # ── S3 ──────────────────────────────────────────────────────────────────────

  DataLakeBucket:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: !Ref BucketName

  AthenaResultsBucket:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: !Sub "${BucketName}-athena-results"

  # ── Glue Data Catalog ────────────────────────────────────────────────────────

  GlueDatabase:
    Type: AWS::Glue::Database
    Properties:
      CatalogId: !Ref AWS::AccountId
      DatabaseInput:
        Name: pulsemarket_db

  GlueTable:
    Type: AWS::Glue::Table
    DependsOn: GlueDatabase
    Properties:
      CatalogId: !Ref AWS::AccountId
      DatabaseName: pulsemarket_db
      TableInput:
        Name: etf_ohlcv
        TableType: EXTERNAL_TABLE
        Parameters:
          classification: parquet
          projection.enabled: "true"
          projection.date.type: date
          projection.date.range: "2023-01-01,NOW"
          projection.date.format: "yyyy-MM-dd"
          projection.date.interval: "1"
          projection.date.interval.unit: DAYS
          storage.location.template: !Sub "s3://${BucketName}/raw/date=${!date}/"
        PartitionKeys:
          - Name: date
            Type: string
        StorageDescriptor:
          Location: !Sub "s3://${BucketName}/raw/"
          InputFormat: org.apache.hadoop.hive.ql.io.parquet.MapredParquetInputFormat
          OutputFormat: org.apache.hadoop.hive.ql.io.parquet.MapredParquetOutputFormat
          SerdeInfo:
            SerializationLibrary: org.apache.hadoop.hive.ql.io.parquet.serde.ParquetHiveSerDe
            Parameters:
              serialization.format: "1"
          Columns:
            - Name: ticker
              Type: string
            - Name: open
              Type: double
            - Name: high
              Type: double
            - Name: low
              Type: double
            - Name: close
              Type: double
            - Name: volume
              Type: bigint

  # ── Athena ──────────────────────────────────────────────────────────────────

  AthenaWorkgroup:
    Type: AWS::Athena::WorkGroup
    Properties:
      Name: pulsemarket
      WorkGroupConfiguration:
        ResultConfiguration:
          OutputLocation: !Sub "s3://${BucketName}-athena-results/query-results/"

  # ── IAM Roles ────────────────────────────────────────────────────────────────

  IngestLambdaRole:
    Type: AWS::IAM::Role
    Properties:
      RoleName: PulseMarketIngestRole
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal:
              Service: lambda.amazonaws.com
            Action: sts:AssumeRole
      ManagedPolicyArns:
        - arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
      Policies:
        - PolicyName: S3WriteAccess
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action:
                  - s3:PutObject
                  - s3:GetObject
                  - s3:ListBucket
                Resource:
                  - !Sub "arn:aws:s3:::${BucketName}"
                  - !Sub "arn:aws:s3:::${BucketName}/*"

  MaterializeLambdaRole:
    Type: AWS::IAM::Role
    Properties:
      RoleName: PulseMarketMaterializeRole
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal:
              Service: lambda.amazonaws.com
            Action: sts:AssumeRole
      ManagedPolicyArns:
        - arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
      Policies:
        - PolicyName: AthenaS3GlueAccess
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action:
                  - athena:StartQueryExecution
                  - athena:GetQueryExecution
                  - athena:GetQueryResults
                  - athena:GetWorkGroup
                Resource: "*"
              - Effect: Allow
                Action:
                  - s3:GetObject
                  - s3:PutObject
                  - s3:GetBucketLocation
                  - s3:ListBucket
                Resource:
                  - !Sub "arn:aws:s3:::${BucketName}"
                  - !Sub "arn:aws:s3:::${BucketName}/*"
                  - !Sub "arn:aws:s3:::${BucketName}-athena-results"
                  - !Sub "arn:aws:s3:::${BucketName}-athena-results/*"
              - Effect: Allow
                Action:
                  - glue:GetDatabase
                  - glue:GetTable
                  - glue:GetPartitions
                Resource: "*"

  StepFunctionsRole:
    Type: AWS::IAM::Role
    Properties:
      RoleName: PulseMarketStepFunctionsRole
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal:
              Service: states.amazonaws.com
            Action: sts:AssumeRole
      Policies:
        - PolicyName: InvokeLambdas
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action:
                  - lambda:InvokeFunction
                Resource: "*"

  SchedulerRole:
    Type: AWS::IAM::Role
    Properties:
      RoleName: PulseMarketSchedulerRole
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal:
              Service: scheduler.amazonaws.com
            Action: sts:AssumeRole
      Policies:
        - PolicyName: StartStateMachine
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action:
                  - states:StartExecution
                Resource: !Ref PipelineStateMachine

  # ── Lambda Functions (placeholders — replaced in docs 02 & 03) ──────────────

  IngestFunction:
    Type: AWS::Serverless::Function
    Properties:
      FunctionName: pulsemarket-ingest
      CodeUri: functions/ingest/
      Handler: handler.handler
      Role: !GetAtt IngestLambdaRole.Arn

  MaterializeFunction:
    Type: AWS::Serverless::Function
    Properties:
      FunctionName: pulsemarket-materialize
      CodeUri: functions/materialize/
      Handler: handler.handler
      Role: !GetAtt MaterializeLambdaRole.Arn

  # ── Step Functions ───────────────────────────────────────────────────────────

  PipelineStateMachine:
    Type: AWS::StepFunctions::StateMachine
    Properties:
      StateMachineName: pulsemarket-pipeline
      RoleArn: !GetAtt StepFunctionsRole.Arn
      DefinitionString: !Sub |
        {
          "Comment": "PulseMarket nightly ETF ingestion pipeline",
          "StartAt": "Ingest",
          "States": {
            "Ingest": {
              "Type": "Task",
              "Resource": "${IngestFunction.Arn}",
              "Next": "Materialize",
              "Retry": [{"ErrorEquals": ["States.ALL"], "IntervalSeconds": 30, "MaxAttempts": 2}]
            },
            "Materialize": {
              "Type": "Task",
              "Resource": "${MaterializeFunction.Arn}",
              "End": true,
              "Retry": [{"ErrorEquals": ["States.ALL"], "IntervalSeconds": 30, "MaxAttempts": 2}]
            }
          }
        }

  # ── EventBridge Scheduler ────────────────────────────────────────────────────

  DailySchedule:
    Type: AWS::Scheduler::Schedule
    Properties:
      Name: pulsemarket-daily
      Description: Trigger PulseMarket pipeline at 5pm ET on weekdays
      ScheduleExpression: "cron(0 21 ? * MON-FRI *)"
      ScheduleExpressionTimezone: "America/New_York"
      FlexibleTimeWindow:
        Mode: "OFF"
      Target:
        Arn: !Ref PipelineStateMachine
        RoleArn: !GetAtt SchedulerRole.Arn

Outputs:
  BucketName:
    Value: !Ref BucketName
    Description: S3 data lake bucket name

  AthenaResultsBucket:
    Value: !Sub "${BucketName}-athena-results"
    Description: S3 bucket for Athena query results

  StateMachineArn:
    Value: !Ref PipelineStateMachine
    Description: Step Functions state machine ARN
```

---

### Step 4: Create samconfig.toml

**File: `infrastructure/samconfig.toml`**

```toml
version = 0.1

[default.global.parameters]
stack_name = "pulsemarket"
region = "us-east-1"

[default.build.parameters]
use_container = true

[default.deploy.parameters]
capabilities = "CAPABILITY_IAM CAPABILITY_NAMED_IAM"
confirm_changeset = false
resolve_s3 = true
disable_rollback = false
```

---

### Step 5: Build and deploy

Run from `infrastructure/` directory:

```bash
cd infrastructure
sam build
sam deploy --guided
```

When `sam deploy --guided` prompts:
- Stack Name: `pulsemarket`
- AWS Region: `us-east-1`
- Parameter BucketName: `pulsemarket-lake` (or `pulsemarket-lake-<your-account-id>` if name is taken)
- Confirm changes: `Y`
- Allow SAM to create IAM roles: `Y`
- Save arguments to samconfig: `Y`

Expected output ends with:
```
Successfully created/updated stack - pulsemarket in us-east-1
```

---

### Step 6: Verify

```bash
aws s3 ls | grep pulsemarket
```

Expected output:
```
YYYY-MM-DD HH:MM:SS pulsemarket-lake
YYYY-MM-DD HH:MM:SS pulsemarket-lake-athena-results
```

```bash
aws glue get-table --database-name pulsemarket_db --name etf_ohlcv --query "Table.Name"
```

Expected output:
```
"etf_ohlcv"
```

---

## Done

Infrastructure is deployed. Proceed to `02-ingest-lambda.md`.
