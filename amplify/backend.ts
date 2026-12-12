import { defineBackend } from "@aws-amplify/backend";
import { RemovalPolicy, Stack } from "aws-cdk-lib";
import { AttributeType, BillingMode, Table } from "aws-cdk-lib/aws-dynamodb";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { revisar } from "./functions/revisar/resource";

const backend = defineBackend({ auth, data, revisar });

const fn = backend.revisar.resources.lambda;
const pila = Stack.of(fn);

// Cupo diario por usuario: contador con TTL (los registros se borran solos a los 2 días).
const uso = new Table(pila, "UsoDiario", {
  partitionKey: { name: "pk", type: AttributeType.STRING },
  billingMode: BillingMode.PAY_PER_REQUEST,
  timeToLiveAttribute: "expira",
  removalPolicy: RemovalPolicy.DESTROY,
});
uso.grantReadWriteData(fn);
backend.revisar.addEnvironment("TABLA_USO", uso.tableName);

// Bedrock: solo el perfil de inferencia us. de Claude Haiku 4.5 y sus modelos base (no "Resource": "*").
fn.addToRolePolicy(
  new PolicyStatement({
    actions: ["bedrock:InvokeModel"],
    resources: [
      `arn:aws:bedrock:${pila.region}:${pila.account}:inference-profile/us.anthropic.claude-haiku-4-5-20251001-v1:0`,
      "arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0",
      "arn:aws:bedrock:us-east-2::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0",
      "arn:aws:bedrock:us-west-2::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0",
    ],
  }),
);

// Logs declarados con retención: un destroy no deja el grupo huérfano (lección del taller bedrock-qa-workshop).
new LogGroup(pila, "LogsRevisar", {
  logGroupName: `/aws/lambda/${fn.functionName}`,
  retention: RetentionDays.TWO_WEEKS,
  removalPolicy: RemovalPolicy.DESTROY,
});

